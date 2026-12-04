// A fresh MCP Apps handshake replaces stale transports. Mutations are never replayed.
export class Connection {
  constructor(createApp,onResult){this.createApp=createApp;this.onResult=onResult;this.app=null;this.ready=null;this.epoch=0;}
  connect(){
    if(this.ready)return this.ready;
    const epoch=this.epoch,app=this.createApp();this.app=app;
    app.ontoolresult=r=>{if(epoch===this.epoch)this.onResult?.(r);};
    const attempt=app.connect(undefined,{timeout:12000}).then(()=>app).catch(async e=>{
      if(this.ready===attempt){this.ready=null;this.app=null;this.epoch++;await app.close().catch(()=>{});}
      throw e;
    });this.ready=attempt;return attempt;
  }
  async reset(){const app=this.app;this.epoch++;this.ready=null;this.app=null;if(app)await app.close().catch(()=>{});return this.connect();}
  async call(name,args={}){
    const epoch=this.epoch,app=await this.connect();if(epoch!==this.epoch)throw Error('连接已更新，请重试本次操作');
    let r;try{r=await app.callServerTool({name,arguments:args},{timeout:name==='snapdag_models'?35000:12000});}catch(e){if(epoch!==this.epoch)throw Error('连接已更新，请重试本次操作');throw e;}
    if(epoch!==this.epoch)throw Error('连接已更新，请重试本次操作');
    if(r.isError)throw Error(r.content?.filter(x=>x.type==='text').map(x=>x.text).join('\n')||'插件请求失败');
    return r.structuredContent||JSON.parse(r.content.find(x=>x.type==='text').text);
  }
}
export const expiredThread=e=>/thread not found/i.test(e?.message||String(e));
