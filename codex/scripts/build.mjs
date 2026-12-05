// Builds the Codex edition from the Claude edition's single-file app.
// app/upstream.html is a copy of ../claude/src/snapdag/app/index.html. This script swaps only the
// platform layer (storage, asking, stopping, reconnecting, image attachments) and keeps
// the original layout, styles and graph interactions.
import {build} from 'esbuild';
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
mkdirSync('dist', {recursive: true});
const bridge = await build({entryPoints: ['app/bridge.mjs'], bundle: true, format: 'iife', minify: true, write: false, target: 'es2022', define: {SNAPDAG_VERSION: JSON.stringify(pkg.version)}});
let html = readFileSync('app/upstream.html', 'utf8');

function replace(from, to) {
  if (!html.includes(from)) throw Error('Upstream UI changed, anchor not found: ' + from.slice(0, 90));
  if (html.indexOf(from) !== html.lastIndexOf(from)) throw Error('Upstream UI anchor is not unique: ' + from.slice(0, 90));
  html = html.replace(from, () => to);
}
function cut(startMarker, endMarker, to = '', {keepEnd = true} = {}) {
  const start = html.indexOf(startMarker), end = html.indexOf(endMarker, start + startMarker.length);
  if (start < 0 || end < 0) throw Error('Upstream UI changed, section not found: ' + startMarker.slice(0, 60));
  html = html.slice(0, start) + to + html.slice(keepEnd ? end : end + endMarker.length);
}

// ---------- image attachments (stored as snapdag-asset:// Markdown images) ----------
replace('</head>', '<style id="snapdag-image-style">\n' + readFileSync('app/images.css', 'utf8') + '</style>\n</head>');
// Inline Markdown: the shared renderer adds attachments, links and safe image handling.
cut('  const inline = t => esc(t)', '\n  const flushP', "  const inline = window.SnapDAG.renderInline || esc;");
replace('  if (n.r && n.r.length) { const rr', "  {const qb=$('detail').querySelector('.qbox');if(qb)qb.innerHTML=(qb.tagName==='DETAILS'?'<summary>你的问题（点击展开）</summary>':'你的问题：')+'<div class=\"md\">'+md(n.t)+'</div>';else if(window.SnapDAG.hasImages?.(n.t))$('detail').querySelector('h2').insertAdjacentHTML('afterend','<div class=\"md\">'+md(n.t)+'</div>');}\n  window.SnapDAG.hydrateImages?.($('detail'));\n  if (n.r && n.r.length) { const rr");
// Titles and card previews show text without image markup.
replace("const title = n => { if (n.s) return n.s;", "const title = n => { if(window.SnapDAG.plainText)n={...n,t:window.SnapDAG.plainText(n.t).trim()||'图片提问',s:window.SnapDAG.plainText(n.s)}; if (n.s) return n.s;");
replace("const plain = a => String(a || '')", "const plain = a => String(window.SnapDAG.plainText ? window.SnapDAG.plainText(a) : (a || ''))");
replace('    world.appendChild(d); el[n.id] = d;', '    window.SnapDAG.cardImages?.(d,n);\n    world.appendChild(d); el[n.id] = d;window.SnapDAG.hydrateImages?.(d);');
// Inputs keep images in a tray; inputRaw/restoreRaw move them in and out as Markdown.
replace("$('eS').value = isQ ? (n.s || '') : n.t; if (isQ) $('eT').value = n.t; $('eA').value = n.a || '';", "$('eS').value = isQ ? (n.s || '') : n.t; if (isQ) restoreRaw('eT',n.t); restoreRaw('eA',n.a || '');");
replace("const s = $('eS').value.trim(), a = $('eA').value, t = isQ ? $('eT').value.trim() : s;", "const s = $('eS').value.trim(), a = inputRaw('eA'), t = isQ ? inputRaw('eT').trim() : s;");
replace("const v = $('q').value; if (!v.trim()) return; $('q').value = '';", "const v = inputRaw('q'); if (!v.trim()) return; restoreRaw('q','');");
replace('<label for="eA">内容（Markdown）</label>', '<label for="eA">内容</label><button class="btn" type="button" data-add-image="eA">添加图片</button>');
const PLUS_MENU = `{ const pb = $('bPlus'), pm = $('plusMenu');
  const open = on => { pm.hidden = !on; pb.setAttribute('aria-expanded', String(on)); if (on) $('miImg').focus(); };
  pb.addEventListener('click', e => { e.stopPropagation(); open(pm.hidden); });
  $('miImg').addEventListener('click', () => open(false));
  $('miChat').addEventListener('click', () => { open(false); $('bChat').click(); });
  document.addEventListener('pointerdown', e => { if (!pm.hidden && !e.target.closest('.plusWrap')) open(false); }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !pm.hidden) { open(false); pb.focus(); } });
}`;

// ---------- question bar: the same "+" menu as the Claude edition (../claude/scripts/page.mjs) ----------
// The upstream image button needs the Claude assets capability; this edition uploads through the plugin.
// "带到对话" moves into the menu too, so the bar is just +, depth and 提问.
const ICON_IMG = '<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><rect x="2.5" y="3.5" width="15" height="13" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="7.5" cy="8" r="1.6" fill="currentColor"/><path d="M3.5 15l4.5-4.5 3 3 2.5-2.5 3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>';
const ICON_CHAT = '<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M4 4.5h12a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1-1.5 1.5H9l-3.5 3v-3H4A1.5 1.5 0 0 1 2.5 13V6A1.5 1.5 0 0 1 4 4.5z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>';
replace('</head>', `<style id="snapdag-plus-style">
.plusWrap{position:relative;display:inline-flex}
.btn.plus{width:36px;padding:0;font-size:22px;font-weight:300;line-height:1;display:inline-grid;place-items:center}
.btn.plus[aria-expanded=true]{background:var(--redsoft);border-color:var(--red);color:var(--red)}
.plusMenu{position:absolute;left:0;bottom:calc(100% + 8px);z-index:30;min-width:220px;background:var(--panel);border:1px solid var(--line);border-radius:12px;box-shadow:0 12px 32px rgba(0,0,0,.18);padding:6px}
.plusMenu[hidden]{display:none}
.plusMenu [role=menuitem]{display:flex;align-items:center;gap:10px;width:100%;min-height:40px;padding:8px 10px;border:0;border-radius:8px;background:none;color:var(--ink);font:inherit;font-size:14px;text-align:left;cursor:pointer}
.plusMenu [role=menuitem]:hover,.plusMenu [role=menuitem]:focus-visible{background:var(--redsoft);color:var(--red);outline:none}
.plusHint{font-size:12px;color:var(--mute);padding:4px 10px 6px}
</style>
</head>`);
replace('<button class="btn" id="bImg" type="button" hidden', '<span class="plusWrap"><button class="btn plus" id="bPlus" type="button" aria-label="添加" aria-haspopup="menu" aria-expanded="false" aria-controls="plusMenu" title="添加图片，或把这条分支带到对话">+</button>'
  + '<div class="plusMenu" id="plusMenu" role="menu" hidden><button type="button" role="menuitem" id="miImg" data-add-image="q">' + ICON_IMG + '图片</button>'
  + '<button type="button" role="menuitem" id="miChat">' + ICON_CHAT + '带到对话</button><div class="plusHint">也可以直接粘贴截图，或拖进提问框</div></div></span><button class="btn" id="bImg" type="button" hidden');
replace('<button class="btn" id="bChat" type="button"', '<button class="btn" id="bChat" type="button" hidden');
replace("$('refs').addEventListener('click'", "window.SnapDAG.setupImages?.();\nwindow.addEventListener('snapdag-image-status',e=>setStatus(e.detail));\n" + PLUS_MENU + "\n$('refs').addEventListener('click'");


// ---------- bring a branch into the Codex chat (full tools there), with clipboard as fallback ----------
replace('>复制到对话</button>', '>带到对话</button>');
replace("const path = pathTo(ui.sel), q = $('q').value.trim(), c = buildCtx(path), r = refTxt(path, refs);", "const path = pathTo(ui.sel), q = inputRaw('q').trim(), c = buildCtx(path), r = refTxt(path, refs);");
replace('回答我的新问题，可以联网查资料。', '回答我的新问题，可以联网查资料、读文件、运行代码。');
replace("if (await copyText(txt)) {", "if (await window.SnapDAG.sendToChat?.(txt)) { restoreRaw('q', ''); saveDraft(); setStatus('已发到对话，回答后说“写回导图”即可挂回这个节点'); }\n  else if (await copyText(txt)) {");
// ---------- Markdown download goes through the host (sandboxed panels cannot download) ----------
replace("try { await DL.save({filename: fname, data: out}); setStatus('已下载 ' + fname); }", "try { const saved = await DL.save({filename: fname, data: out}); setStatus(saved && saved.savedTo ? '已保存到 ' + saved.savedTo : '已下载 ' + fname); }");
// A map Codex asked to show may arrive with the next update.
replace('function afterMaps() {\n  renderMapList();', "function afterMaps() {\n  renderMapList();\n  if (focusWait && maps[focusWait.mapId] && !goneMaps.has(focusWait.mapId)) { const f = focusWait; focusWait = null; want.m = f.mapId; want.n = f.nodeId; openMap(f.mapId); return; }");
// ---------- Markdown export names images instead of linking to local attachments ----------
replace("out += '> 问题：' + n.t.replace(", "out += '> 问题：' + window.SnapDAG.exportText(n.t).replace(");
replace("if (n.a) out += noBlobMd(n.a).replace(", "if (n.a) out += window.SnapDAG.exportText(n.a).replace(");
// ---------- drafts keep their images (stored under the earlier key) ----------
replace("function loadDraft() { $('q').value = cur ? LS.get(draftKey(cur), '') : ''; }", "function loadDraft() { restoreRaw('q', cur ? LS.get('snapdag-question-' + cur, '') : ''); }");
replace("function saveDraft() { if (cur) LS.set(draftKey(cur), $('q').value); }", "function saveDraft() { if (cur) LS.set('snapdag-question-' + cur, inputRaw('q')); }");

// ---------- bridge script ----------
replace('<script>', '<script>' + bridge.outputFiles[0].text.replaceAll('</script', '<\\/script') + '</script>\n<script>');

// ---------- asking and stopping go through the plugin backend ----------
cut('async function ask(question, parentId, reuse) {', '\nfunction updateBusy', `async function ask(question, parentId, reuse) {
  question=String(question||'').trim();if(!question)return;
  try {
    if(!SAMPLE)throw Error('插件尚未连接，请点“刷新连接”');
    const mapId=cur;if(mapId===draft)await materializeDraft(question);
    const path=pathTo(parentId),rs=reuse?(reuse.r||[]):refs.filter(id=>id!==parentId&&byId(id)&&!path.some(x=>x.id===id));
    const id=newId();const result=await window.SnapDAG.start({mapId,nodeId:id,parentId:parentId||null,question,refs:rs,tier:$('tier').value,model:$('modelChoice').value||null,reuseId:reuse?.id||null});
    refs=[];ui.sel=result.job.nodeId;ui.draftRoot=false;ui.collapsed=ui.collapsed.filter(x=>x!==parentId);saveUi();editing=false;merge();focusNode(ui.sel);setStatus('Codex 正在回答…');saveDraft();
  } catch(e) {if(!inputRaw('q'))restoreRaw('q',question);saveDraft();setStatus(e.message);}
}
`);
replace("try { for (const i of ids) await store.delNode(m, i); await store.delMap(m); setStatus('已删除导图'); } catch (er) { setStatus(failMsg(er)); }", "try { await store.delMap(m); setStatus('已删除导图'); } catch (er) { goneMaps.delete(m);opened=false;setStatus(failMsg(er)); }");
replace("if (id === 'aStop' && live[n.id]) { live[n.id].stopped = true; live[n.id].ctrl.abort(); }", "if (id === 'aStop') window.SnapDAG.cancel(n.jobId).then(r=>{if(r&&r.requested)setStatus('已请求停止，等待发起提问的窗口处理…');}).catch(e=>setStatus(e.message));");
replace("try { await store.putMap(id, {title: q.slice(0, 24), createdAt: now, updatedAt: now, origin: 'page'}); } catch (e) { setStatus(failMsg(e)); }", "try { await store.putMap(id, {title: (window.SnapDAG.plainText?.(q).trim()||'图片提问').slice(0, 24), createdAt: now, updatedAt: now, origin: 'page'}); } catch (e) { draft=id;pendingMap=null;throw e; }");

// ---------- connection: the upstream "刷新连接" button re-runs the plugin handshake ----------
replace('<span class="status" id="status">正在连接…</span>', '<span class="status" id="status" role="status" aria-live="polite">正在连接…</span>');
cut('function reconnect() {', "$('bRc').addEventListener('click', reconnect);", '', {keepEnd: false});
replace('<div class="sw" id="sw"></div>', '<div class="sw" id="sw"></div><label class="pl" for="modelChoice">回答模型</label><select id="modelChoice" style="width:100%" aria-label="回答模型"><option value="">Codex 默认</option></select><div class="hint" id="modelInfo">标准沿用模型默认推理深度；深入使用 high。</div>');

const initStart = html.indexOf('(async () => {', html.indexOf('/* ---------- start ---------- */')), initEnd = html.indexOf('\n})();', initStart) + 6;
if (initStart < 0 || initEnd < 6) throw Error('Start-up block not found');
html = html.slice(0, initStart) + `
function inputRaw(id){const el=$(id);return window.SnapDAG.inputValue?window.SnapDAG.inputValue(el):el.value;}
function restoreRaw(id,value){const el=$(id);if(window.SnapDAG.restoreInput)window.SnapDAG.restoreInput(el,value);else el.value=value;}
// Codex (or a chat that loaded a conversation) can open the panel on a given map and node.
let focusWait=null;
function focusMap(f){if(!f||!f.mapId)return;want.m=f.mapId;want.n=f.nodeId||null;if(maps[f.mapId]&&!goneMaps.has(f.mapId)){focusWait=null;openMap(f.mapId);}else focusWait=f;}
window.addEventListener('snapdag-focus',e=>focusMap(e.detail));
let bound=false;
function attach(connected){DB=connected.db;SAMPLE=true;DL=connected.downloads;if(!bound){bound=true;focusMap(window.SnapDAG.pendingFocus?.());watchMaps();}}
function showModels(result){const select=$('modelChoice'),previous=select.value||LS.get('snapdag-codex-model','');
  select.replaceChildren(new Option('Codex 默认',''));
  for(const model of result.models){const o=document.createElement('option');o.value=model.id;o.textContent=model.name;select.appendChild(o);}
  if([...select.options].some(o=>o.value===previous))select.value=previous;
  $('modelInfo').textContent='标准沿用模型默认推理深度；深入使用 high。登录方式：'+result.authType;
}
function rcBusy(on){$('bRc').disabled=on;$('bRc').classList.toggle('spin',on);}
$('modelChoice').addEventListener('change',()=>LS.set('snapdag-codex-model',$('modelChoice').value));
window.addEventListener('snapdag-models',e=>showModels(e.detail));
window.addEventListener('snapdag-status',e=>{
  const d=e.detail;setStatus(d.message);setConn(d.error?'warn':d.connection==='connecting'?'':'on',d.detail||d.message);
  $('status').title=d.detail||'';
  if(d.connection){$('bAsk').disabled=d.connection!=='online';rcBusy(d.connection==='connecting');}
});
$('bRc').title='重新连接插件后台，并读取最新导图';
$('bRc').addEventListener('click',async()=>{
  saveDraft();rcBusy(true);$('bAsk').disabled=true;
  try{attach(await window.SnapDAG.reconnect());$('bAsk').disabled=false;setConn('on','已连接导图和 Codex 回答服务');setStatus('已重新连接');}
  catch(e){setConn('warn',e.message);/* The bridge reports a recovery-specific message. */}
  finally{rcBusy(false);}
});
(async()=>{
  $('bAsk').disabled=true;
  try{attach(await window.SnapDAG.connect());showModels(await window.SnapDAG.models());$('bAsk').disabled=false;}
  catch(e){setConn('warn',e.message);setStatus('连接失败，请点“刷新连接”');$('status').title=e.message;}
})();` + html.slice(initEnd);

html = html.replaceAll('Claude', 'Codex').replaceAll('claude.ai', 'Codex');
if (/window\.claude|claude\.use/.test(html)) throw Error('Claude-only platform code is still present');
writeFileSync('dist/app.html', html);
await build({entryPoints: ['server/index.mjs'], outfile: 'dist/server.mjs', bundle: true, platform: 'node', format: 'esm', target: 'node22', define: {SNAPDAG_VERSION: JSON.stringify(pkg.version)}, banner: {js: "import {createRequire} from 'node:module';const require=createRequire(import.meta.url);"}});
console.log('Built SnapDAG for Codex ' + pkg.version);
