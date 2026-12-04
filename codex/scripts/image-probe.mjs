// Isolated, real multimodal test; never writes into production maps.
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {deflateSync} from 'node:zlib';
import {Images} from '../server/images.mjs';
import {Store} from '../server/store.mjs';
import {CodexClient} from '../server/codex.mjs';
import {Jobs} from '../server/jobs.mjs';
const crc=bytes=>{let n=0xffffffff;for(const b of bytes){n^=b;for(let k=0;k<8;k++)n=(n>>>1)^((n&1)?0xedb88320:0);}return (n^0xffffffff)>>>0;};
const chunk=(name,bytes)=>{const type=Buffer.from(name),n=Buffer.alloc(4),check=Buffer.alloc(4);n.writeUInt32BE(bytes.length);check.writeUInt32BE(crc(Buffer.concat([type,bytes])));return Buffer.concat([n,type,bytes,check]);};
const width=240,height=120,raw=Buffer.alloc(height*(width*3+1),255);
for(let y=0;y<height;y++){raw[y*(width*3+1)]=0;for(let x=0;x<width;x++){const rgb=x>=25&&x<95&&y>=25&&y<95?[230,20,20]:(x-175)**2+(y-60)**2<35**2?[20,40,230]:[255,255,255];for(let c=0;c<3;c++)raw[y*(width*3+1)+1+x*3+c]=rgb[c];}}
const header=Buffer.alloc(13);header.writeUInt32BE(width,0);header.writeUInt32BE(height,4);header[8]=8;header[9]=2;
const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
const dir=mkdtempSync(join(tmpdir(),'snapdag-image-probe-')),images=new Images(dir),store=new Store(dir),codex=new CodexClient(dir),jobs=new Jobs(store,codex,images);
const deadline=setTimeout(()=>{console.error('Image probe timed out');jobs.close();process.exit(1);},120000);
try{
  const {uri}=images.store(png);store.mutate([{type:'putMap',mapId:'mprobe',data:{title:'图片验证'}}]);
  jobs.start({mapId:'mprobe',nodeId:'nprobe',question:`请观察附件，用一句中文描述两个图形各自的颜色、形状和左右位置。不要联网。\n![测试附件](${uri})`,tier:'default'});
  let job;do{await new Promise(r=>setTimeout(r,200));job=store.getJob('nprobe');}while(['queued','running'].includes(job.status));
  console.log(JSON.stringify({status:job.status,model:job.model,effort:job.effort,text:job.text,error:job.error}));
  if(job.status!=='completed'||!['左','右','红','蓝','方','圆'].every(x=>job.text.includes(x)))throw Error('真实图片识别未通过');
}finally{clearTimeout(deadline);jobs.close();store.close();setTimeout(()=>rmSync(dir,{recursive:true,force:true}),1800);}
