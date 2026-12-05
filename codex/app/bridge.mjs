import {renderInline,plainText,exportText,hydrateImages,setupImageInputs,restoreInput,inputValue,cardImages} from './images.mjs';
import {imageTokens} from '../shared/images.mjs';
import {App} from '@modelcontextprotocol/ext-apps';
import {Connection,expiredThread} from './connection.mjs';
let state={revision:0,maps:[]},ready,recovery,stopped=false,timer,pollEpoch=0,failures=0,link='connecting';
const listeners=new Set(),streams=new Map(),cursors={};
const report=(message,error=false,extra={})=>window.dispatchEvent(new CustomEvent('snapdag-status',{detail:{message,error,...extra}}));
function status(next,message,error=false,detail=''){link=next;report(message,error,{connection:next,detail});}
function accept(s){if(!s||s.revision<state.revision)return;state=s;emit();}
function emit(){for(const l of listeners)l();}
// snapdag_open({mapId,nodeId}) asks the panel to show that map and node.
let focus=null;
function onToolInput(p){const a=p?.arguments||{};if(typeof a.mapId==='string'&&a.mapId){focus={mapId:a.mapId,nodeId:typeof a.nodeId==='string'?a.nodeId:null};window.dispatchEvent(new CustomEvent('snapdag-focus',{detail:focus}));}}
const transport=new Connection(()=>{const app=new App({name:'SnapDAG',version:typeof SNAPDAG_VERSION==='string'?SNAPDAG_VERSION:'dev'},{availableDisplayModes:['fullscreen']},{autoResize:false});app.ontoolinput=onToolInput;return app;},r=>{if(r.structuredContent?.state)accept(r.structuredContent.state);});
const caps=async()=>(await transport.connect()).getHostCapabilities?.()||{};
async function call(name,args={}){try{return await transport.call(name,args);}catch(e){if(expiredThread(e))status('expired','聊天连接已失效，请点“重新连接”',true,e.message);throw e;}}
function nodes(map){return (map?.nodes||[]).map(n=>{const s=streams.get(n.jobId);return {...n,busy:n.status==='pending',a:n.status==='pending'&&s?.text?s.text.replace(/^\s*标题\s*[:：][^\n]*\n?/,''):n.a};});}
// Writes go out one at a time and in order, so an undo restores parents before their children.
let writeChain=Promise.resolve();
const db={collection(path){return {onSnapshot(fn,onError){const listener=()=>{try{const parts=path.split('/'),items=parts.length===1?state.maps.map(({nodes,...m})=>m):nodes(state.maps.find(m=>m.id===parts[1]));fn({metadata:{fromCache:false},docs:items.map(d=>({id:d.id,data:()=>({...d})}))});}catch(e){onError?.(e);}};listeners.add(listener);listener();return ()=>listeners.delete(listener);}};},doc(path){const parts=path.split('/'),mapId=parts[1],nodeId=parts[3];const write=(type,data)=>(writeChain=writeChain.catch(()=>{}).then(async()=>{const old=state.maps.find(m=>m.id===mapId)?.nodes.find(n=>n.id===nodeId);const r=await call('snapdag_write',{ops:[{type:type+(nodeId?'Node':'Map'),mapId,nodeId,data,expectedVersion:nodeId&&old?old.v:undefined}]});accept(r.state);}));return {set:d=>write('put',d),update:d=>write('patch',d),delete:()=>write('delete')};}};
// Sandboxed panels cannot download directly: ask the host, otherwise save into ~/Downloads through the plugin.
const downloads={async save({filename,data}){
  if((await caps()).downloadFile){const r=await (await transport.connect()).downloadFile({contents:[{type:'resource',resource:{uri:'file:///'+encodeURIComponent(filename),mimeType:'text/markdown',text:data}}]});if(r?.isError)throw {code:'declined',message:'已取消下载'};return {};}
  const r=await call('snapdag_save_download',{filename,text:data});return {savedTo:r.path};
}};
function schedule(delay){clearTimeout(timer);if(!stopped)timer=setTimeout(()=>poll(),delay);}
async function poll(){
  if(stopped||recovery)return;
  const epoch=++pollEpoch;let active=false;
  try{
    const r=await call('snapdag_poll',{revision:state.revision,cursors});if(epoch!==pollEpoch||stopped)return;
    if(failures||link==='offline'){failures=0;await reconnect();return;}
    for(const j of r.jobs){const old=streams.get(j.id)||{text:''};if(j.delta)old.text+=j.delta;Object.assign(old,j);streams.set(j.id,old);cursors[j.id]=j.offset;active ||= ['queued','running'].includes(j.status);
      if(j.status==='running')report(j.activity==='search'?`${j.model||'Codex'} · 正在联网搜索…`:`${j.model||'Codex'} · ${j.effort||'默认'} · 正在回答…`);
      else if(j.error&&!old.reported){report(j.error,j.status==='failed');old.reported=true;}
      else if(j.status==='completed'&&!old.reported){report(`已保存 · ${j.model||'Codex'} · ${((j.metrics?.totalMs||0)/1000).toFixed(1)} 秒`);old.reported=true;}
    }
    if(r.state)accept(r.state);else if(active)emit();failures=0;
  }catch(e){
    if(epoch!==pollEpoch||stopped)return;
    failures++;
    if(expiredThread(e)){await reconnect().catch(()=>{});return;}
    status('offline',failures<4?'连接暂时中断，正在重试；也可点“重新连接”':'连接中断，请点“重新连接”',true,e.message);
    if(failures>=4)return;
  }
  if(epoch===pollEpoch)schedule(failures?Math.min(30000,2000*2**failures):active?400:document.hidden?15000:3000);
}
function reconnect(){
  if(recovery)return recovery;
  pollEpoch++;clearTimeout(timer);stopped=false;status('connecting','正在重新连接…');
  recovery=(async()=>{
    try{
      await transport.reset();
      const snap=await call('snapdag_snapshot');
      const models=await call('snapdag_models'); // Real backend health check, not cached UI state.
      accept(snap.state);failures=0;status('online','已连接，可以继续提问');
      window.dispatchEvent(new CustomEvent('snapdag-models',{detail:models}));
      return {db,downloads};
    }catch(e){
      if(expiredThread(e))status('expired','聊天连接已失效，请关闭此导图后重新打开；草稿已保留',true,e.message);
      else status('offline','重连未成功，请稍后再试；草稿已保留',true,e.message);
      throw e;
    }finally{recovery=null;if(link==='online')schedule(0);}
  })();return recovery;
}
async function imageCall(name,args){try{return await call(name,args);}catch(e){if(/unknown tool|not found|not registered|method.*not/i.test(e.message)&&!expiredThread(e))throw Error('图片功能需要新版后台，请退出并重新打开 Codex');throw e;}}
window.SnapDAG={
 renderInline, plainText, exportText, restoreInput, inputValue, cardImages,
 pendingFocus:()=>focus,
 // Put a branch into the Codex chat when the host allows it; the caller falls back to the clipboard.
 async sendToChat(text){try{if(!(await caps()).message)return false;const r=await (await transport.connect()).sendMessage({role:'user',content:[{type:'text',text}]});return !r?.isError;}catch{return false;}},
 async openLink(url){const r=await (await transport.connect()).openLink({url});if(r?.isError)throw Error('无法打开链接');},
 hasImages:text=>imageTokens(text).length>0,
 hydrateImages:root=>hydrateImages(root,uri=>imageCall('snapdag_image_read',{uri})),
 uploadImage:data=>imageCall('snapdag_image_upload',{data}),
 setupImages:()=>setupImageInputs(window.SnapDAG),
 connect(){if(!ready)ready=(async()=>{await transport.connect();accept((await call('snapdag_snapshot')).state);return {db,downloads};})().catch(e=>{ready=null;status(expiredThread(e)?'expired':'offline','连接失败，请点“重新连接”',true,e.message);throw e;});return ready;},
 reconnect,
 async start(args){if(link!=='online')throw Error('请先点击“重新连接”，连接成功后再提问');const r=await call('snapdag_start',args);accept(r.state);schedule(0);return r;},
 async cancel(id){const r=await call('snapdag_cancel',{id});accept(r.state);return r;},
 async models(){try{const result=await call('snapdag_models');failures=0;status('online','已连接，可以继续提问');schedule(0);return result;}catch(e){status(expiredThread(e)?'expired':'offline','回答服务未连接，请点“重新连接”',true,e.message);throw e;}},
 snapshot:()=>structuredClone(state),
};
const resume=()=>{if(!stopped&&!document.hidden&&!recovery){if(link==='offline')reconnect().catch(()=>{});else if(link==='online')schedule(0);}};
window.addEventListener('online',resume);window.addEventListener('focus',resume);document.addEventListener('visibilitychange',resume);
window.addEventListener('pagehide',()=>{stopped=true;pollEpoch++;clearTimeout(timer);});
window.addEventListener('pageshow',e=>{if(e.persisted){stopped=false;reconnect().catch(()=>{});}});
