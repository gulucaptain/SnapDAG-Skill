import {mkdirSync,readFileSync,writeFileSync,openSync,closeSync,fstatSync} from 'node:fs';
import {join,isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {assetPattern,imageTokens} from '../shared/images.mjs';
import {downloadImage} from './remote-images.mjs';
export const maxImageBytes=8*1024*1024;
function format(bytes){
  if(bytes.length>=24&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return ['png','image/png'];
  if(bytes.length>=4&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return ['jpg','image/jpeg'];
  if(bytes.length>=10&&/^GIF8[79]a$/.test(bytes.subarray(0,6).toString()))return ['gif','image/gif'];
  if(bytes.length>=16&&bytes.subarray(0,4).toString()==='RIFF'&&bytes.subarray(8,12).toString()==='WEBP')return ['webp','image/webp'];
  throw Error('仅支持 PNG、JPEG、GIF、WebP 图片');
}
export class Images{
  constructor(dir){this.pending=new Map();this.dir=join(dir,'assets');mkdirSync(this.dir,{recursive:true,mode:0o700});}
  store(bytes){
    if(!bytes.length||bytes.length>maxImageBytes)throw Error('图片大小不能超过 8 MB');
    const [ext,mimeType]=format(bytes),id=createHash('sha256').update(bytes).digest('hex')+'.'+ext,path=join(this.dir,id);
    try{writeFileSync(path,bytes,{flag:'wx',mode:0o600});}catch(e){if(e.code!=='EEXIST')throw e;}
    return {uri:'snapdag-asset://'+id,mimeType,size:bytes.length};
  }
  upload(data){
    if(data.length>Math.ceil(maxImageBytes/3)*4||data.length%4||!/^[A-Za-z0-9+/]*={0,2}$/.test(data))throw Error('图片数据不正确或超过 8 MB');
    return this.store(Buffer.from(data,'base64'));
  }
  importPath(path){
    if(path.startsWith('file:'))path=fileURLToPath(path);
    if(!isAbsolute(path))throw Error('图片需要绝对路径');
    const fd=openSync(path,'r');try{const stat=fstatSync(fd);if(!stat.isFile()||stat.size>maxImageBytes)throw Error('图片须为不超过 8 MB 的普通文件');return this.store(readFileSync(fd));}finally{closeSync(fd);}
  }
  path(uri){const m=assetPattern.exec(uri);if(!m)throw Error('图片编号不正确');return join(this.dir,m[1]);}
  read(uri){const bytes=readFileSync(this.path(uri));if(bytes.length>maxImageBytes)throw Error('图片超过 8 MB');const [,mime]=format(bytes);return {dataUri:`data:${mime};base64,${bytes.toString('base64')}`};}
  // A web image is downloaded once (public HTTPS only, see remote-images.mjs) and then kept like an attachment.
  async resolve(uri){
    if(assetPattern.test(uri))return uri;
    if(!uri.startsWith('https://'))throw Error('网页图片需要 HTTPS 地址');
    const key=createHash('sha256').update(uri).digest('hex'),index=join(this.dir,'remote-'+key+'.json');
    try{const saved=JSON.parse(readFileSync(index,'utf8')).uri;this.read(saved);return saved;}catch{}
    if(this.pending.has(uri))return this.pending.get(uri);
    const promise=(async()=>{const image=this.store(await downloadImage(uri,maxImageBytes));writeFileSync(index,JSON.stringify({uri:image.uri}),{mode:0o600});return image.uri;})().finally(()=>this.pending.delete(uri));
    this.pending.set(uri,promise);return promise;
  }
  async readImage(uri){const saved=await this.resolve(uri);return {...this.read(saved),uri:saved};}
  // Convert temporary chat image paths on explicit import, while retaining prose.
  preserve(markdown){
    let text=String(markdown||'');for(const t of imageTokens(text).reverse()){
      if(t.src.startsWith('/')||t.src.startsWith('file:')){const image=this.importPath(t.src);const alt=t.alt.replace(/[\[\]\\]/g,'\\$&');text=text.slice(0,t.start)+`![${alt}](${image.uri})`+text.slice(t.end);}
    }return text;
  }
  // Texts come in priority order (current question first, then nearest steps).
  // Sends at most 8 images / 20 MB and skips the rest instead of failing the question.
  async modelInput(text,{maxCount=8,maxBytes=20*1024*1024}={}){
    const refs=[...new Set((Array.isArray(text)?text:[text]).flatMap(s=>imageTokens(s).map(t=>t.src)).filter(src=>assetPattern.test(src)||src.startsWith('https://')))];
    let total=0;const input=[],used=[],skipped=[];
    for(const ref of refs){
      if(input.length>=maxCount){skipped.push(ref);continue;}
      let uri,bytes;try{uri=await this.resolve(ref);bytes=readFileSync(this.path(uri));format(bytes);}catch{skipped.push(ref);continue;}
      if(total+bytes.length>maxBytes){skipped.push(ref);continue;}
      total+=bytes.length;input.push({type:'localImage',path:this.path(uri)});used.push(ref);
    }
    return Object.assign(input,{used,skipped});
  }
}
