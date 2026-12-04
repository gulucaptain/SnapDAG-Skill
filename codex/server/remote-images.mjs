import {VERSION} from './version.mjs';
import {lookup} from 'node:dns/promises';
import {request} from 'node:https';
import {BlockList,isIP} from 'node:net';
const blocked=new BlockList();
for(const [ip,bits] of [['0.0.0.0',8],['10.0.0.0',8],['100.64.0.0',10],['127.0.0.0',8],['169.254.0.0',16],['172.16.0.0',12],['192.0.0.0',24],['192.0.2.0',24],['192.168.0.0',16],['198.18.0.0',15],['198.51.100.0',24],['203.0.113.0',24],['224.0.0.0',4],['240.0.0.0',4]])blocked.addSubnet(ip,bits,'ipv4');
const globalV6=new BlockList();globalV6.addSubnet('2000::',3,'ipv6');
const blockedV6=new BlockList();for(const [ip,bits] of [['2001::',23],['2001:db8::',32],['2002::',16]])blockedV6.addSubnet(ip,bits,'ipv6');
export function publicAddress(ip){const family=isIP(ip);return family===4?!blocked.check(ip,'ipv4'):family===6&&globalV6.check(ip,'ipv6')&&!blockedV6.check(ip,'ipv6');}
export async function imageDestination(value,resolve=lookup){
  const url=new URL(value);
  if(url.protocol!=='https:'||url.username||url.password||(url.port&&url.port!=='443'))throw Error('网页图片需要公开的 HTTPS 地址');
  const hostname=url.hostname.replace(/^\[|\]$/g,'');
  const addresses=isIP(hostname)?[{address:hostname,family:isIP(hostname)}]:await resolve(hostname,{all:true});
  if(!addresses.length||addresses.some(a=>!publicAddress(a.address)))throw Error('无法读取这个图片地址');
  return {url,addresses};
}
// Pin the validated DNS result for the request. Validate every redirect too.
export async function downloadImage(value,maxBytes,{resolve=lookup,send=request}={}){
  const deadline=Date.now()+10000;
  for(let redirects=0;redirects<=3;redirects++){
    const timeLeft=deadline-Date.now();if(timeLeft<=0)throw Error('网页图片加载超时，请重试');
    let timer;const target=await Promise.race([imageDestination(value,resolve),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('网页图片地址解析超时')),timeLeft);})]).finally(()=>clearTimeout(timer));
    const result=await new Promise((resolve,reject)=>{
      const remaining=deadline-Date.now();if(remaining<=0){reject(Error('网页图片加载超时'));return;}
      let req;const timeout=setTimeout(()=>req?.destroy(Error('网页图片加载超时')),remaining);
      const done=(error,value)=>{clearTimeout(timeout);error?reject(error):resolve(value);};
      req=send(target.url,{headers:{Accept:'image/png,image/jpeg,image/gif,image/webp', 'User-Agent':'SnapDAG/'+VERSION},lookup:(_host,options,callback)=>{const address=target.addresses[0];callback(null,...(options.all?[[address]]:[address.address,address.family]));}},res=>{
        if([301,302,303,307,308].includes(res.statusCode)){const location=res.headers.location;res.destroy();try{done(null,{redirect:location?new URL(location,target.url).href:null});}catch{done(Error('图片重定向地址无效'));}return;}
        if(res.statusCode!==200){res.destroy();done(Error('网站未能提供图片（'+res.statusCode+'）'));return;}
        if(Number(res.headers['content-length'])>maxBytes){res.destroy();done(Error('图片超过 8 MB'));return;}
        const chunks=[];let size=0;
        res.on('data',chunk=>{size+=chunk.length;if(size>maxBytes){res.destroy();done(Error('图片超过 8 MB'));}else chunks.push(chunk);});
        res.on('end',()=>done(null,{bytes:Buffer.concat(chunks)}));res.on('error',e=>done(e));res.on('aborted',()=>done(Error('图片下载中断，请重试')));
      });
      req.on('error',e=>done(e));req.end();
    });
    if(result.bytes)return result.bytes;
    if(!result.redirect)throw Error('图片重定向地址无效');value=result.redirect;
  }
  throw Error('图片重定向次数过多');
}
