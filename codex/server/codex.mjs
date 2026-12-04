import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {mkdirSync,openSync,closeSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {EventEmitter} from 'node:events';
import {VERSION} from './version.mjs';
export class CodexClient extends EventEmitter{
  constructor(dir){super();this.dir=resolve(dir);this.seq=0;this.pending=new Map();this.process=null;this.ready=null;}
  async connect(){
    if(this.ready)return this.ready;
    const attempt=this.start().catch(e=>{if(this.ready===attempt)this.close();throw e;});this.ready=attempt;return attempt;
  }
  async start(){
    mkdirSync(join(this.dir,'agent'),{recursive:true});
    const env={...process.env};delete env.OPENAI_API_KEY;delete env.CODEX_API_KEY;
    const log=openSync(join(this.dir,'codex.log'),'a',0o600);
    this.process=spawn(process.env.SNAPDAG_CODEX_BIN||'codex',['app-server','--listen','stdio://','--disable','shell_tool','--disable','apps','--disable','multi_agent','--disable','computer_use','--disable','browser_use','--disable','shell_snapshot','--enable','skip_host_skill_discovery','-c','web_search="live"','-c','mcp_servers={}','-c','plugins."snapdag-codex@snapdag-local".enabled=false'],{cwd:join(this.dir,'agent'),env,stdio:['pipe','pipe',log]});closeSync(log);
    const child=this.process;child.on('error',e=>this.broken(e,child));child.on('exit',(code)=>this.broken(Error('Codex 后台退出：'+code),child));
    createInterface({input:this.process.stdout}).on('line',line=>{try{if(this.process===child)this.receive(JSON.parse(line));}catch(e){this.emit('diagnostic',e.message);}});
    await this.rpc('initialize',{clientInfo:{name:'snapdag_codex',title:'SnapDAG',version:VERSION},capabilities:{experimentalApi:true}});
    this.send({method:'initialized',params:{}});
    const account=await this.rpc('account/read',{refreshToken:false});
    if(!account.account)throw Error('Codex 尚未登录。请先完成 codex login，然后重新连接插件。');
    const models=await this.rpc('model/list',{limit:100});this.models=models.data||[];
    this.authType=account.account.type;
    return {authType:this.authType,models:this.models};
  }
  broken(error,child=this.process){if(!child||child!==this.process)return;this.process=null;this.ready=null;for(const p of this.pending.values()){clearTimeout(p.timer);p.reject(error);}this.pending.clear();this.emit('closed',error);}
  send(message){if(!this.process||this.process.exitCode!==null)throw Error('Codex 未连接');this.process.stdin.write(JSON.stringify(message)+'\n');}
  rpc(method,params={},timeout=45000){return new Promise((resolve,reject)=>{const id=++this.seq;const timer=setTimeout(()=>{this.pending.delete(id);reject(Error('Codex 接口超时：'+method));},timeout);this.pending.set(id,{resolve,reject,timer});try{this.send({id,method,params});}catch(e){clearTimeout(timer);this.pending.delete(id);reject(e);}});}
  receive(msg){
    if(msg.id!=null&&!msg.method){const p=this.pending.get(msg.id);if(!p)return;clearTimeout(p.timer);this.pending.delete(msg.id);if(msg.error)p.reject(Error(msg.error.message));else p.resolve(msg.result);return;}
    if(msg.id!=null&&msg.method){
      if(/requestApproval$/.test(msg.method))this.send({id:msg.id,result:{decision:'decline'}});
      else this.send({id:msg.id,error:{code:-32601,message:'SnapDAG supports research Q&A; interactive execution requests are unavailable.'}});
      return;
    }
    this.emit('notification',msg);
  }
  async health({allowRestart=true}={}){
    await this.connect();
    try{const result=await this.rpc('account/read',{refreshToken:false},8000);if(!result.account)throw Error('Codex 尚未登录');return {authType:result.account.type,models:this.models};}
    catch(e){if(!allowRestart)throw Error('回答仍在进行，暂不重启后台；请稍后重连。'+e.message);this.close();return this.connect();}
  }
  close(){const p=this.process;if(p){this.broken(Error('Codex 连接已关闭'),p);p.stdin.end();setTimeout(()=>{if(p.exitCode===null)p.kill('SIGTERM');},1500).unref();}this.ready=null;}

}
