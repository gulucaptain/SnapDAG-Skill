import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {Store} from '../server/store.mjs';import {CodexClient} from '../server/codex.mjs';import {Jobs} from '../server/jobs.mjs';
const dir=mkdtempSync(join(tmpdir(),'snapdag-reconnect-')),store=new Store(dir),codex=new CodexClient(dir),jobs=new Jobs(store,codex);
const timeout=setTimeout(()=>{console.error('Recovery test timed out');jobs.close();process.exit(1);},90000);
try{const first=await codex.health();const firstPid=codex.process.pid;await new Promise(resolve=>{codex.once('closed',resolve);codex.process.kill('SIGTERM');});const next=await codex.health();const secondPid=codex.process.pid;
store.mutate([{type:'putMap',mapId:'mprobe',data:{title:'恢复测试'}}]);jobs.start({mapId:'mprobe',nodeId:'nprobe',question:'这是连接恢复验证，只回复“连接恢复测试成功”。',tier:'default'});let j;do{await new Promise(r=>setTimeout(r,200));j=store.getJob('nprobe');}while(['queued','running'].includes(j.status));
if(j.status!=='completed'||!j.text.includes('连接恢复测试成功'))throw Error(j.error||'Recovery answer missing');
console.log(JSON.stringify({authType:first.authType,reconnectedAuthType:next.authType,processReplaced:firstPid!==secondPid,answerStatus:j.status,model:j.model,effort:j.effort,text:j.text}));
}finally{clearTimeout(timeout);jobs.close();store.close();setTimeout(()=>rmSync(dir,{recursive:true,force:true}),1800);}
