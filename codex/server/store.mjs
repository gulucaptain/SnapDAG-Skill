import {DatabaseSync} from 'node:sqlite';
import {mkdirSync} from 'node:fs';
import {join} from 'node:path';
const clone=x=>structuredClone(x);
export function validate(state){
  const mids=new Set();
  for(const m of state.maps){
    if(!/^m[a-z0-9_-]+$/.test(m.id)||mids.has(m.id)||typeof m.title!=='string')throw Error('导图编号或标题不正确');mids.add(m.id);
    const by=new Map(m.nodes.map(n=>[n.id,n]));if(by.size!==m.nodes.length)throw Error('节点编号重复');
    for(const n of m.nodes){
      if(!/^n[a-z0-9_-]+$/.test(n.id)||!['q','o'].includes(n.k)||typeof n.t!=='string'||typeof n.a!=='string')throw Error('节点格式不正确');
      const seen=new Set();let x=n;while(x){if(seen.has(x.id))throw Error('节点不能形成环');seen.add(x.id);if(x.p&&!by.has(x.p))throw Error('父节点不存在');x=by.get(x.p);}
    }
  }
}
// Same budget and wording as the panel's context estimate (buildCtx in app/upstream.html),
// so "较远 n 步已压缩" in the panel describes exactly what the model receives.
export const CONTEXT_BUDGET=24000,CONTEXT_KEEP=2;
const stripDiagrams=a=>String(a||'').replace(/```\s*(svg|mermaid)[\s\S]*?(```|$)/gi,'〔一张示意图，代码略〕');
export const brief=a=>{const s=stripDiagrams(a).replace(/\n{2,}/g,'\n');return s.length>500?s.slice(0,500)+'…（较远的上下文，已压缩）':s;};
const step=(n,i,a)=>n.k==='o'?`【第${i+1}步·用户选中的方案】${n.t}\n${a}`:`【第${i+1}步·${i===0?'主题':'追问'}】${n.t}\n【回答】\n${a}`;
export function branchContext(map,parent,refs=[]){
  const by=new Map(map.nodes.map(n=>[n.id,n])),path=[],seen=new Set();let n=by.get(parent);
  while(n){if(seen.has(n.id))throw Error('分支形成环');seen.add(n.id);path.unshift(n);n=by.get(n.p);}
  const extra=[...new Set([...refs,...path.flatMap(n=>n.r||[])])].filter(id=>!seen.has(id)&&by.has(id));
  const answers=path.map(n=>n.a||'');let total=path.reduce((s,n,i)=>s+step(n,i,answers[i]).length,0),compressed=0;
  for(let j=0;j<path.length-CONTEXT_KEEP&&total>CONTEXT_BUDGET;j++){const short=brief(answers[j]);total-=step(path[j],j,answers[j]).length-step(path[j],j,short).length;answers[j]=short;compressed++;}
  const clean=(n,answer)=>({id:n.id,kind:n.k,question:n.t,answer});
  return {path:path.map((n,i)=>clean(n,answers[i])),references:extra.map(id=>clean(by.get(id),brief(by.get(id).a))),compressedSteps:compressed};
}
export class Store{
  constructor(dir){
    mkdirSync(dir,{recursive:true,mode:0o700});this.db=new DatabaseSync(join(dir,'snapdag.sqlite'));
    this.db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS state(id INTEGER PRIMARY KEY CHECK(id=1), payload TEXT NOT NULL); CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY,payload TEXT NOT NULL); CREATE TABLE IF NOT EXISTS cancels(id TEXT PRIMARY KEY,at INTEGER NOT NULL);');
    this.db.prepare('INSERT OR IGNORE INTO state VALUES(1,?)').run(JSON.stringify({revision:1,maps:[]}));
  }
  snapshot(){return JSON.parse(this.db.prepare('SELECT payload FROM state WHERE id=1').get().payload);}
  transaction(fn){this.db.exec('BEGIN IMMEDIATE');try{const state=this.snapshot(),result=fn(state);validate(state);state.revision++;this.db.prepare('UPDATE state SET payload=? WHERE id=1').run(JSON.stringify(state));this.db.exec('COMMIT');return {state,result};}catch(e){this.db.exec('ROLLBACK');throw e;}}
  mutate(ops){return this.transaction(state=>{
    for(const op of ops){
      const m=state.maps.find(m=>m.id===op.mapId),now=Date.now();
      if(op.type==='putMap'){if(m)throw Error('导图已存在');state.maps.push({id:op.mapId,title:op.data.title,createdAt:now,updatedAt:now,v:now,nodes:[]});continue;}
      if(!m)throw Error('导图不存在');
      if(op.type==='patchMap'){m.title=String(op.data.title??m.title);m.updatedAt=now;continue;}
      if(op.type==='deleteMap'){if(m.nodes.some(n=>n.status==='pending'))throw Error('请先停止正在生成的回答');state.maps=state.maps.filter(x=>x.id!==m.id);continue;}
      const n=m.nodes.find(n=>n.id===op.nodeId);
      if(op.type==='deleteNode'&&!n)continue;
      if(op.expectedVersion!=null&&Number(n?.v||0)!==op.expectedVersion)throw Error('节点已有新修改，请刷新后重试');
      if(n?.status==='pending')throw Error('请先停止该节点的回答');
      if(op.type==='deleteNode'){
        const ids=new Set([op.nodeId]);let count;do{count=ids.size;m.nodes.forEach(x=>{if(ids.has(x.p))ids.add(x.id);});}while(ids.size!==count);
        if(m.nodes.some(x=>ids.has(x.id)&&x.status==='pending'))throw Error('分支中仍有正在生成的回答');
        m.nodes=m.nodes.filter(x=>!ids.has(x.id));m.nodes.forEach(x=>{x.r=(x.r||[]).filter(id=>!ids.has(id));});
      }else if(op.type==='putNode'||op.type==='patchNode'){
        if(!n&&op.type==='patchNode')throw Error('节点不存在');
        const d=op.data||{},allowed=Object.fromEntries(Object.entries(d).filter(([k])=>['p','k','t','s','a','c','r'].includes(k)));
        const next={...(n||{p:null,k:'q',t:'',a:'',c:now}),...allowed,id:op.nodeId,v:Math.max(now,(n?.v||0)+1)};
        if(n)m.nodes[m.nodes.indexOf(n)]=next;else m.nodes.push(next);
      }else throw Error('不支持的操作');
      m.updatedAt=now;
    }
  }).state;}
  getJob(id){const row=this.db.prepare('SELECT payload FROM jobs WHERE id=?').get(id);return row?JSON.parse(row.payload):null;}
  saveJob(job){this.db.prepare('INSERT INTO jobs VALUES(?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload').run(job.id,JSON.stringify(job));}
  // A stop pressed in another Codex window: the process that owns the answer picks it up.
  requestCancel(id){this.db.prepare('INSERT OR IGNORE INTO cancels VALUES(?,?)').run(id,Date.now());}
  takeCancel(id){return this.db.prepare('DELETE FROM cancels WHERE id=?').run(id).changes>0;}
  allJobs(){return this.db.prepare('SELECT payload FROM jobs').all().map(r=>JSON.parse(r.payload));}
  close(){this.db.close();}
}
