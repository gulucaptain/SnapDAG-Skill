// Turns the source page (src/snapdag/app/index.html) into the page this edition publishes: the same page and maps, answers through the local server `host:snapdag`
// when it is reachable, and a quieter question bar:
//   - no "联网" or "复制到对话" buttons: the page picks local Claude or Claude-in-the-page by
//     itself, and web access is one switch under 自定义;
//   - images go through a "+" menu (paste and drag still work);
//   - web images in answers are loaded through the local server and kept as the page's own images.
// Every anchor must appear exactly once, so an upstream change breaks the build loudly
// instead of shipping a half-patched page.

export function patchPage(html) {
  const replace = (from, to) => {
    const i = html.indexOf(from);
    if (i < 0) throw Error('Upstream page changed, anchor not found: ' + from.slice(0, 80));
    if (html.indexOf(from, i + 1) >= 0) throw Error('Upstream page anchor is not unique: ' + from.slice(0, 80));
    html = html.slice(0, i) + to + html.slice(i + from.length);
  };

  // ---------- question bar ----------
  replace('</head>', STYLE + '</head>');
  replace('<button class="btn" id="bImg" type="button" hidden title="附加图片：也可以直接粘贴或拖进提问框">图片</button>',
    '<span class="plusWrap"><button class="btn plus" id="bImg" type="button" hidden aria-label="添加" aria-haspopup="menu" aria-expanded="false" aria-controls="plusMenu" title="添加图片">+</button>'
    + '<div class="plusMenu" id="plusMenu" role="menu" hidden><button type="button" role="menuitem" id="miImg">'
    + '<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><rect x="2.5" y="3.5" width="15" height="13" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="7.5" cy="8" r="1.6" fill="currentColor"/><path d="M3.5 15l4.5-4.5 3 3 2.5-2.5 3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>'
    + '图片</button><div class="plusHint">也可以直接粘贴截图，或拖进提问框</div></div></span>');
  replace("$('bImg').addEventListener('click', () => $('fImg').click());", PLUS_MENU);
  replace('<button class="btn" id="bChat" type="button"', '<button class="btn" id="bChat" type="button" hidden');
  replace("showDlg('当前视图不能向 Claude 提问。请在 claude.ai 里打开 SnapDAG；也可以点“复制到对话”，把这条分支带到 Claude 对话里问。');",
    "showDlg('当前视图不能向 Claude 提问。请在 Claude 网页版或桌面版里打开 SnapDAG。');");
  // The search-connector switch never shows; web access lives under 自定义.
  replace('没有连接器时，也可以点“复制到对话”，在对话里联网问。', '');
  replace("b.hidden = false; b.classList.toggle('on', on);", "b.hidden = true; b.classList.toggle('on', on); showSource();");

  // ---------- 自定义: web switch and where answers come from ----------
  replace('<div class="sw" id="sw"></div>', '<div class="sw" id="sw"></div>'
    + '<div class="pl">回答时联网</div><div class="seg" id="segWeb" style="grid-template-columns:repeat(2,minmax(0,1fr))"><button type="button" data-web="1">开</button><button type="button" data-web="0">关</button></div>'
    + '<div class="pl">回答来自</div><div class="srcInfo" id="srcInfo">页面内的 Claude</div>');

  replace('const MAXP = 3;', LOCAL_BLOCK + 'const MAXP = 3;');

  // ---------- ask(): local Claude first, Claude in the page as the fallback ----------
  replace("setStatus('Claude 正在回答…');", "setStatus(localActive() ? '本机 Claude 正在回答…' : 'Claude 正在回答…');");
  replace("  let note = '', webUsed = 0; webIssue = '';", "  let note = '', webUsed = 0, viaLocal = false, localUsed = 0; webIssue = ''; localNote = '';");
  replace('    if (MCP && webOn && webList.length) {', '    const localPrompt = prompt + (webOn ? LOCAL_RULE : NO_WEB_RULE);\n    if (MCP && webOn && webList.length) {');
  replace('    const res = await SAMPLE(prompt, opt);', `    let res = null;
    const localBytes = new TextEncoder().encode(localPrompt).length;
    if (localActive() && localBytes < LOCAL_BUDGET) {
      const imgs = pk.blobs.length ? await localImages(pk.blobs, LOCAL_BUDGET - localBytes) : [];
      if (!imgs) localNote = '图片太大或格式不支持，本机 Claude 收不下，这次用页面内的 Claude 回答';
      else {
        try { res = await askLocal(localPrompt, opt, imgs); viaLocal = true; localUsed = res.used || 0; }
        catch (e) {
          if (node.stopped || opt.signal.aborted) throw e;
          const code = e && e.code, why = e && e.message || code || '未知错误';
          if (LOCAL_DOWN[code]) localOff(code === 'server_not_connected' ? '本机服务没有运行，这次改用页面内的 Claude 回答' : '本机 Claude 现在不能用（' + why + '），这次改用页面内的 Claude 回答');
          else localNote = '本机 Claude 没答完（' + why + '），这次改用页面内的 Claude 回答';
          node.raw = ''; show(); setStatus('改用页面内的 Claude 回答…');
        }
      }
    } else if (localActive()) localNote = '上下文太长，本机 Claude 收不下，这次用页面内的 Claude 回答';
    if (!res) res = await SAMPLE(prompt, opt);`);
  replace("(webIssue ? '；' + webIssue : '')", "(webIssue ? '；' + webIssue : '') + (viaLocal ? `（本机 Claude${localUsed ? '，联网 ' + localUsed + ' 次' : ''}）` : '') + (localNote ? '；' + localNote : '')");

  // Detect the local server when the page starts and when the user reconnects.
  replace('then(m => { MCP = m; detectWeb(); });', 'then(m => { MCP = m; detectLocal(); detectWeb(); });');
  replace('  detectWeb();\n}', '  detectLocal();\n  detectWeb();\n}');
  return html;
}

// Kept out of the page's own <style> blocks (they stay byte-for-byte upstream).
const STYLE = `<style id="snapdag-local-style">
.plusWrap{position:relative;display:inline-flex}
.btn.plus{width:36px;padding:0;font-size:22px;font-weight:300;line-height:1;display:inline-grid;place-items:center}
.btn.plus[hidden]{display:none}
.btn.plus[aria-expanded=true]{background:var(--redsoft);border-color:var(--red);color:var(--red)}
.plusMenu{position:absolute;left:0;bottom:calc(100% + 8px);z-index:30;min-width:200px;background:var(--panel);border:1px solid var(--line);border-radius:12px;box-shadow:0 12px 32px rgba(0,0,0,.18);padding:6px}
.plusMenu[hidden]{display:none}
.plusMenu [role=menuitem]{display:flex;align-items:center;gap:10px;width:100%;min-height:40px;padding:8px 10px;border:0;border-radius:8px;background:none;color:var(--ink);font:inherit;font-size:14px;text-align:left;cursor:pointer}
.plusMenu [role=menuitem]:hover,.plusMenu [role=menuitem]:focus-visible{background:var(--redsoft);color:var(--red);outline:none}
.plusHint{font-size:12px;color:var(--mute);padding:4px 10px 6px}
.srcInfo{font-size:13px;line-height:1.5}
</style>
`;

const PLUS_MENU = String.raw`{ const pb = $('bImg'), pm = $('plusMenu');
  const open = on => { pm.hidden = !on; pb.setAttribute('aria-expanded', String(on)); if (on) $('miImg').focus(); };
  pb.addEventListener('click', e => { e.stopPropagation(); open(pm.hidden); });
  $('miImg').addEventListener('click', () => { open(false); $('fImg').click(); });
  document.addEventListener('pointerdown', e => { if (!pm.hidden && !e.target.closest('.plusWrap')) open(false); }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !pm.hidden) { open(false); pb.focus(); } });
}`;

const LOCAL_BLOCK = String.raw`/* ---------- local Claude: SnapDAG's local server in the Claude desktop app (host:snapdag) ---------- */
// The server answers with the user's own Claude Code, which brings Claude's built-in web search
// and page reading. Where it is not reachable (browser, phone, other viewers, server not running)
// the page asks Claude directly, with the search connector when one is connected. The choice is
// automatic; 自定义 shows which one answers.
// A page's tool call carries about 1 MiB in all: the prompt (UTF-8) plus images (base64) stay under 900 KiB.
const LOCAL = 'host:snapdag', LOCAL_BUDGET = 900 * 1024;
// Codes that mean this view cannot use the local server now: stop trying until "刷新连接".
const LOCAL_DOWN = {server_not_connected: 1, server_not_found: 1, not_in_manifest: 1, approval_required: 1, consent_required: 1, blocked_by_policy: 1, capability_disabled: 1, capability_removed: 1, not_granted: 1, selection_required: 1, cancelled: 1, bad_request: 1, transform_error: 1};
const LOCAL_RULE = '\n\n联网：你可以用 WebSearch 搜索网页、用 WebFetch 阅读网页原文。问题涉及最新进展、具体数字、论文、产品或你不确定的事实时，先查证再回答；查完再动笔，正文里不要描述你的搜索过程。用了网上的信息时，在正文最后加一节「### 来源」，每行一个 [标题](https://…) 链接。问题不需要最新信息时不要搜索。需要配图时（产品外观、论文里的图表、地图等），可以在正文里放网上图片的直链：![说明](https://…)，每个回答最多 3 张，页面会把图片下载保存；这一条取代上面「不要用 ![](网址) 引用网上的图片」的要求。';
const NO_WEB_RULE = '\n\n用户关掉了联网：只根据上面的内容和你已有的知识回答，可能过时的地方明说。';
let localOk = false, localNote = '', localGen = 0;
// webOn (declared with the search connector) is one switch for both paths.
function localActive() { return !!(MCP && localOk); }
function showSource() {
  const el = $('srcInfo'); if (!el) return;
  el.textContent = localActive() ? '本机 Claude（你电脑上的 Claude Code）' + (webOn ? '，自带联网搜索和网页阅读' : '，不联网')
    : 'Claude（页面内）' + (!webOn ? '，不联网' : webList.length ? '，用 ' + webList[0].server + ' 联网' : '，没有连接搜索连接器，不能联网');
  document.querySelectorAll('#segWeb button').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.web === '1') === webOn)));
}
async function detectLocal() {
  const gen = ++localGen; let found = false;
  if (MCP) { try { const r = await MCP.listTools(LOCAL); found = ((r && r.servers) || []).some(x => x.server === LOCAL && (x.tools || []).some(t => t.name === 'start_answer')); } catch (e) { found = false; } }
  if (gen !== localGen) return;
  localOk = found; showSource();
}
function localOff(msg) { localOk = false; localNote = msg || ''; showSource(); }
$('segWeb').addEventListener('click', e => {
  const b = e.target.closest('[data-web]'); if (!b) return;
  webOn = b.dataset.web === '1'; LS.set('snapdag-web', webOn); showSource();
  setStatus(webOn ? '已开启：回答时可以联网' : '已关闭：回答时不联网');
});
showSource();
// Web images: fetched by the local server (the page's own CSP blocks remote images), shown as
// data: URIs, and saved as the page's own images when a local answer is kept.
const webCache = new Map();
function localImage(url) {
  if (!webCache.has(url)) {
    const p = MCP.callTool(LOCAL, 'fetch_image', {url}, {cache: false}).then(r => { const x = r && r.payload; if (!x || !x.data || !x.media_type) throw {message: '没有拿到图片'}; return x; });
    p.catch(() => {}); webCache.set(url, p); // a failed address is not retried until the page reloads
    if (webCache.size > 40) webCache.delete(webCache.keys().next().value);
  }
  return webCache.get(url);
}
const b64Blob = x => new Blob([Uint8Array.from(atob(x.data), c => c.charCodeAt(0))], {type: x.media_type});
webImages = root => {
  if (!localActive()) return;
  root.querySelectorAll('.wimg:not([data-tried])').forEach(box => {
    box.dataset.tried = '1';
    const a = box.querySelector('a');
    localImage(box.dataset.src).then(x => {
      if (!box.isConnected) return;
      const g = new Image(); g.alt = box.dataset.alt || '网页图片'; g.src = 'data:' + x.media_type + ';base64,' + x.data;
      box.prepend(g); if (a) { a.textContent = '图片来源 ↗'; a.className = 'wnote'; }
    }).catch(e => {
      if (!box.isConnected) return;
      const n = document.createElement('span'); n.className = 'wnote'; n.textContent = '这张网页图片没能加载' + (e && e.message ? '：' + e.message : ''); box.appendChild(n);
    });
  });
};
keepWebImages = async text => {
  if (!localActive() || !ASSETS) return text;
  const urls = [...new Set([...String(text).matchAll(/!\[[^\]]*\]\((https:\/\/[^)\s]+)/g)].map(m => m[1]))].slice(0, 6);
  if (!urls.length) return text;
  setStatus('正在保存回答里的网页图片…');
  for (const u of urls) {
    try {
      const x = await localImage(u), f = new File([b64Blob(x)], 'web.' + x.media_type.split('/')[1].replace('jpeg', 'jpg'), {type: x.media_type});
      const id = (await ASSETS.upload(f)).id;
      if (blobUrl(id)) text = text.split('](' + u).join('](/_blob/' + id);
    } catch (e) { /* kept as a web link; shown through the local server while it runs */ }
  }
  return text;
};
function blobB64(b) { return new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => no(r.error); r.readAsDataURL(b); }); }
// Returns the images, or null when they do not fit in the byte budget (the page then asks Claude directly).
async function localImages(blobs, budget) {
  const out = []; let n = 0;
  for (const b of blobs) {
    const type = /^image\/(png|jpeg|webp|gif)$/.test(b.type) ? b.type : await sniffImage(b);
    if (!type) return null;
    const d = await blobB64(b); n += d.length; if (!d || n > budget) return null;
    out.push({media_type: type, data: d});
  }
  return out;
}
// Stored attachments can come back without a type; read it from the file's first bytes.
async function sniffImage(b) {
  try {
    const x = new Uint8Array(await b.slice(0, 12).arrayBuffer()), hex = [...x].map(v => v.toString(16).padStart(2, '0')).join('');
    if (hex.startsWith('89504e47')) return 'image/png';
    if (hex.startsWith('ffd8ff')) return 'image/jpeg';
    if (hex.startsWith('474946')) return 'image/gif';
    if (hex.startsWith('52494646') && hex.slice(16, 24) === '57454250') return 'image/webp';
  } catch (e) {}
  return null;
}
const nap = (ms, signal) => new Promise(r => { const t = setTimeout(r, ms); if (signal) signal.addEventListener('abort', () => { clearTimeout(t); r(); }, {once: true}); });
// Start an answer on the local server and poll it until it finishes. Rejects like SAMPLE does:
// {code, message, text?} with the partial text kept.
async function askLocal(prompt, opt, images) {
  const st = await MCP.callTool(LOCAL, 'start_answer', {prompt, tier: opt.modelTier || 'default', web: webOn, images}, {cache: false});
  const id = st && st.payload && st.payload.jobId;
  if (!id) throw {code: 'local_failed', message: '本机服务没有返回任务'};
  let text = '', act = '', misses = 0, stopped = false;
  const stop = () => { if (stopped) return; stopped = true; MCP.callTool(LOCAL, 'cancel_answer', {jobId: id}, {cache: false}).catch(() => {}); };
  opt.signal.addEventListener('abort', stop, {once: true});
  if (opt.signal.aborted) stop();
  try {
    for (let i = 0; ; i++) {
      await nap(i < 4 ? 350 : 700, opt.signal);
      if (opt.signal.aborted) throw {code: 'aborted', text};
      let s;
      try { s = (await MCP.callTool(LOCAL, 'get_answer', {jobId: id}, {cache: false})).payload; misses = 0; }
      catch (e) {
        if (opt.signal.aborted) throw {code: 'aborted', text};
        // A busy or briefly unreachable bridge: retry a few times before giving up.
        if (e && !LOCAL_DOWN[e.code] && e.code !== 'tool_error' && ++misses <= 5) { await nap(600 * misses, opt.signal); continue; }
        stop(); throw {code: e && e.code || 'local_failed', message: e && e.message, text};
      }
      if (!s || typeof s !== 'object') continue;
      if (typeof s.text === 'string' && s.text !== text) { text = s.text; opt.onText({text, delta: ''}); }
      if (s.activity && s.activity !== act) { act = s.activity; setStatus('本机 Claude ' + act); }
      if (s.status === 'done') return {text: s.text || text, truncated: false, used: (s.searches || 0) + (s.fetches || 0)};
      if (s.status === 'cancelled') throw {code: 'aborted', text};
      if (s.status === 'error') throw {code: 'local_failed', message: s.error || '未知错误', text};
    }
  } finally { opt.signal.removeEventListener('abort', stop); }
}

`;
