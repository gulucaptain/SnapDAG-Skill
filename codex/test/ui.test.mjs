import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {JSDOM,VirtualConsole} from 'jsdom';
const pause=()=>new Promise(r=>setTimeout(r,30));
test('original UI loads nodes, submits selected branch, shows streaming answer and cancels',async()=>{const html=readFileSync('dist/app.html','utf8'),scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)],errors=[];const vc=new VirtualConsole();vc.on('jsdomError',e=>{if(!e.message.includes('CSS'))errors.push(e.message);});const dom=new JSDOM(html.replace(/<script>[\s\S]*?<\/script>/g,''),{url:'https://snapdag.test/',runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:vc});const w=dom.window;w.matchMedia=()=>({matches:false,addEventListener(){}});w.CSS={escape:x=>x};const state={revision:1,maps:[{id:'mtest',title:'原版导图',nodes:[{id:'nroot',p:null,k:'q',t:'根问题',a:'原有回答',c:1}]}]},listeners=[];let started,cancelled;
const emit=()=>listeners.forEach(f=>f());const db={collection(path){return {onSnapshot(fn){const f=()=>fn({metadata:{fromCache:false},docs:(path==='maps'?state.maps:state.maps[0].nodes).map(n=>({id:n.id,data:()=>({...n,busy:n.status==='pending'})}))});listeners.push(f);f();return ()=>listeners.splice(listeners.indexOf(f),1);}}},doc(){return {set:async()=>{},update:async()=>{},delete:async()=>{}}}};
w.SnapDAG={connect:async()=>({db,downloads:{save:async()=>{}}}),models:async()=>({authType:'chatgpt',models:[{id:'test-model',name:'测试模型'}]}),async start(args){started=args;state.maps[0].nodes.push({id:args.nodeId,p:args.parentId,k:'q',t:args.question,a:'增量正文',status:'pending',jobId:args.nodeId,c:2});emit();return {job:{nodeId:args.nodeId}};},async cancel(id){cancelled=id;state.maps[0].nodes.at(-1).status='cancelled';emit();}};
try{w.eval(scripts.at(-1)[1]);await pause();assert.equal(w.document.getElementById('mapName').textContent,'原版导图');assert.equal(w.document.getElementById('bAsk').disabled,false);assert.equal(w.document.querySelectorAll('.node').length,1);w.document.getElementById('q').value='继续问';w.document.getElementById('askForm').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await pause();assert.equal(started.parentId,'nroot');assert.equal(started.question,'继续问');assert.equal(w.document.querySelectorAll('.node').length,2);assert.ok(w.document.getElementById('detail').textContent.includes('增量正文'));w.document.getElementById('aStop').click();await pause();assert.equal(cancelled,started.nodeId);assert.equal(w.document.getElementById('aStop'),null);w.document.getElementById('bCustom').click();assert.equal(w.document.getElementById('pop').hidden,false);assert.equal(w.document.getElementById('modelChoice').options.length,2);assert.deepEqual(errors,[]);}finally{dom.window.close();}});

test('question bar matches the Claude edition: one + menu holds 图片 and 带到对话', () => {
  const html = readFileSync('dist/app.html', 'utf8');
  assert.match(html, /id="bPlus"[^>]*aria-haspopup="menu"/);
  assert.match(html, /id="miImg" data-add-image="q"/);
  assert.match(html, /id="miChat"/);
  assert.match(html, /id="bChat" type="button" hidden/);
  assert.equal((html.match(/data-add-image="q"/g) || []).length, 1, 'no separate 图片 button');
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
  assert.equal(new Set(ids).size, ids.length, 'ids stay unique');
});
