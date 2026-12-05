import {Images,maxImageBytes} from './images.mjs';
import {readFileSync,mkdirSync,existsSync,writeFileSync} from 'node:fs';
import {homedir} from 'node:os';
import {join,basename} from 'node:path';
import {VERSION} from './version.mjs';
import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js';
import {StdioServerTransport} from '@modelcontextprotocol/sdk/server/stdio.js';
import {registerAppTool,registerAppResource,RESOURCE_MIME_TYPE} from '@modelcontextprotocol/ext-apps/server';
import {z} from 'zod';
import {Store} from './store.mjs';
import {CodexClient} from './codex.mjs';
import {Jobs} from './jobs.mjs';
// Maps live outside the plugin folder so updates and reinstalls never touch them.
const dir=process.env.SNAPDAG_DATA_DIR||join(homedir(),'.snapdag');
mkdirSync(dir,{recursive:true,mode:0o700});
const store=new Store(dir);
const images=new Images(dir),codex=new CodexClient(dir),jobs=new Jobs(store,codex,images);
const server=new McpServer({name:'snapdag-codex',version:VERSION}),uri=`ui://snapdag/app-v${VERSION}.html`;
const result=data=>({content:[{type:'text',text:JSON.stringify(data)}],structuredContent:data});
const safe=fn=>async(args)=>{try{return result(await fn(args));}catch(e){return {isError:true,content:[{type:'text',text:e.message}]};}};
// Read the UI once at start-up, so a plugin update that replaces this folder cannot break an open panel.
const appHtml=readFileSync(new URL('./app.html',import.meta.url),'utf8');
// Chats opened with an earlier version keep their panel working after an update.
const uiUris=[...new Set([uri,'ui://snapdag/app.html',...['0.1.1','0.1.2','0.1.3','0.1.4','0.1.5','0.1.6'].map(v=>`ui://snapdag/app-v${v}.html`)])];
for(const [i,resourceUri] of uiUris.entries())registerAppResource(server,`snapdag-ui-${i}`,resourceUri,{},async()=>({contents:[{uri:resourceUri,mimeType:RESOURCE_MIME_TYPE,text:appHtml,_meta:{'openai/ui':{availableDisplayModes:['fullscreen'],preferredDisplayMode:'fullscreen'},ui:{prefersBorder:false,csp:{resourceDomains:['https://fonts.googleapis.com','https://fonts.gstatic.com','https://cdn.jsdelivr.net','data:','blob:']}}}}]}));
registerAppTool(server,'snapdag_open',{title:'SnapDAG',description:'打开 SnapDAG 思维导图面板，在里面沿分支提问，回答由后台 Codex 生成并自动保存。刚载入或写回导图后，传入 mapId（可加 nodeId）直接显示那张导图和节点。',inputSchema:{file:z.object({name:z.string(),resourceUri:z.string()}).optional(),mapId:z.string().optional().describe('要显示的导图 id'),nodeId:z.string().optional().describe('要选中的节点 id')},annotations:{readOnlyHint:true,destructiveHint:false,openWorldHint:false},_meta:{ui:{resourceUri:uri},'openai/ui':{entrypoints:[{type:'thread'},{type:'file',extensions:['.snapdag']}]}}},safe(()=>({state:store.snapshot()})));
const tool=(name,description,inputSchema,fn)=>registerAppTool(server,name,{description,inputSchema,annotations:{readOnlyHint:['snapdag_snapshot','snapdag_poll','snapdag_models'].includes(name),destructiveHint:name==='snapdag_write',openWorldHint:name==='snapdag_start'},_meta:{ui:{visibility:name==='snapdag_snapshot'?['app','model']:['app']}}},safe(fn));
tool('snapdag_snapshot','读取导图状态',{},()=>({state:store.snapshot()}));
tool('snapdag_image_upload','保存用户选择或粘贴的图片',{data:z.string().max(Math.ceil(maxImageBytes/3)*4)},({data})=>images.upload(data));
registerAppTool(server,'snapdag_image_read',{description:'读取已保存的图片附件',inputSchema:{uri:z.string()},annotations:{readOnlyHint:true,openWorldHint:false},_meta:{ui:{visibility:['app']}}},async({uri})=>{try{return {content:[{type:'text',text:'图片已读取'}],structuredContent:await images.readImage(uri)};}catch(e){return {isError:true,content:[{type:'text',text:e.message}]};}});
server.registerTool('snapdag_store_image',{description:'用户要求将含图片的对话载入导图时，持久保存已提供的本地生成图或上传图，返回用于 Markdown 的 snapdag-asset URI。',inputSchema:{path:z.string()},annotations:{readOnlyHint:false,destructiveHint:false,openWorldHint:false}},safe(({path})=>images.importPath(path)));

// Markdown export when the host cannot download: saved into ~/Downloads (or the data folder).
tool('snapdag_save_download','把导出的 Markdown 保存到下载文件夹',{filename:z.string().max(200),text:z.string().max(20*1024*1024)},({filename,text})=>{
  const folder=existsSync(join(homedir(),'Downloads'))?join(homedir(),'Downloads'):join(dir,'exports');mkdirSync(folder,{recursive:true});
  const base=(basename(filename).replace(/[\\/:*?"<>|\x00-\x1f]/g,'-').replace(/\.md$/i,'')||'SnapDAG').slice(0,120);
  let path=join(folder,base+'.md');for(let i=1;existsSync(path);i++)path=join(folder,`${base} (${i}).md`);
  writeFileSync(path,text,{flag:'wx',mode:0o600});return {path};
});
tool('snapdag_write','原子保存导图编辑',{ops:z.array(z.object({type:z.enum(['putMap','patchMap','deleteMap','putNode','patchNode','deleteNode']),mapId:z.string(),nodeId:z.string().optional(),data:z.record(z.unknown()).optional(),expectedVersion:z.number().optional()})).max(1000)},({ops})=>({state:store.mutate(ops)}));
tool('snapdag_start','异步生成分支答案',{mapId:z.string(),nodeId:z.string(),parentId:z.string().nullable().optional(),question:z.string().min(1).max(100000),refs:z.array(z.string()).max(200).optional(),tier:z.enum(['quick','default','complex']).optional(),model:z.string().nullable().optional(),reuseId:z.string().nullable().optional()},args=>jobs.start(args));
tool('snapdag_poll','读取回答增量',{revision:z.number().optional(),cursors:z.record(z.number().int().min(0)).optional()},({revision,cursors})=>jobs.poll(revision,cursors));
tool('snapdag_cancel','停止回答并保留已生成内容',{id:z.string()},async({id})=>{const r=await jobs.cancel(id);return {state:store.snapshot(),requested:!!r?.requested};});
tool('snapdag_models','读取已登录 Codex 可用模型',{},async()=>{const {authType,models}=await codex.health({allowRestart:jobs.running.size===0});return {authType,models:models.map(m=>({id:m.id,model:m.model,name:m.displayName||m.id,isDefault:m.isDefault,defaultReasoningEffort:m.defaultReasoningEffort}))};});
server.registerTool('snapdag_import',{description:'将用户明确要求载入的对话或回答保存到导图。更新现有图须提供读取快照时的 expectedRevision；保留未修改节点。',inputSchema:{maps:z.array(z.object({id:z.string(),title:z.string(),nodes:z.array(z.object({id:z.string(),p:z.string().nullable(),k:z.enum(['q','o']),t:z.string(),a:z.string(),s:z.string().optional(),r:z.array(z.string()).optional(),c:z.number().optional()}))})),expectedRevision:z.number().optional()},annotations:{readOnlyHint:false,destructiveHint:false,openWorldHint:false}},safe(({maps,expectedRevision})=>{maps=maps.map(m=>({...m,nodes:m.nodes.map(n=>({...n,t:images.preserve(n.t),a:images.preserve(n.a)}))}));const {state}=store.transaction(s=>{if(expectedRevision!=null&&s.revision!==expectedRevision)throw Error('导图已有修改，请重新读取后合并');for(const incoming of maps){const m=s.maps.find(m=>m.id===incoming.id),now=Date.now();if(!m){s.maps.push({...incoming,createdAt:now,updatedAt:now,nodes:incoming.nodes.map(n=>({...n,c:n.c||now,v:now}))});continue;}if(expectedRevision==null)throw Error('更新已有导图需要 expectedRevision');m.title=incoming.title;m.updatedAt=now;for(const n of incoming.nodes){const prior=m.nodes.find(x=>x.id===n.id);if(prior?.status==='pending')throw Error('请先停止正在回答的节点');const next={...prior,...n,c:n.c||prior?.c||now,v:Math.max(now,(prior?.v||0)+1)};if(prior)m.nodes[m.nodes.indexOf(prior)]=next;else m.nodes.push(next);}}});return {revision:state.revision,mapIds:maps.map(m=>m.id)};}));
let closed=false;const close=()=>{if(closed)return;closed=true;jobs.close();store.close();setTimeout(()=>process.exit(0),100).unref();};
process.on('SIGTERM',close);process.on('SIGINT',close);process.stdin.on('end',close);
await server.connect(new StdioServerTransport());
