// Panel side of image attachments: loading previews, the attachment tray under an input,
// node-card thumbnails, the large-image viewer, and picking/pasting images.
import {renderInline, imageTokens, stripImages, imageHtml, safeUrl, escapeHtml, plainText} from '../shared/images.mjs';
export {renderInline, plainText};
// Downloaded Markdown cannot open snapdag-asset:// links: name the image instead.
export const exportText = s => { let t = String(s || ''); for (const x of imageTokens(t).reverse()) t = t.slice(0, x.start) + '〔图片：' + (x.alt || '图片') + '〕' + t.slice(x.end); return t; };

const cache = new Map(), trays = new WeakMap();
let api;
const report = message => window.dispatchEvent(new CustomEvent('snapdag-image-status', {detail: message}));

// Fill every .snap-image under root with the image bytes read through the plugin.
export async function hydrateImages(root, read) {
  await Promise.all([...root.querySelectorAll('.snap-image')].map(async box => {
    if (box.dataset.loading) return; box.dataset.loading = 'true';
    const uri = box.dataset.image, img = box.querySelector('img'), note = box.querySelector('.image-note'), retry = box.querySelector('.image-retry'), open = box.querySelector('.image-open');
    try {
      if (!cache.has(uri)) { const pending = read(uri).catch(e => { cache.delete(uri); throw e; }); cache.set(uri, pending); if (cache.size > 32) cache.delete(cache.keys().next().value); }
      const {dataUri} = await cache.get(uri); if (!box.isConnected) return;
      img.onload = () => { note.hidden = true; if (open) open.disabled = false; };
      img.onerror = () => { img.hidden = true; note.hidden = false; note.textContent = '图片未能显示'; retry.hidden = false; if (open) open.disabled = true; delete box.dataset.loading; cache.delete(uri); };
      img.src = dataUri; img.hidden = false; note.hidden = true; retry.hidden = true;
      if (img.complete && img.naturalWidth > 0 && open) open.disabled = false;
    } catch (e) { note.textContent = '图片加载失败'; note.title = e.message; retry.hidden = false; delete box.dataset.loading; }
  }));
}

// The tray keeps images out of the text box; inputValue() puts them back as Markdown on submit.
function trayFor(el) {
  let t = trays.get(el); if (t) return t;
  const tray = document.createElement('div'); tray.className = 'attachment-tray'; tray.setAttribute('aria-label', '图片附件'); tray.hidden = true; el.after(tray);
  t = {el, tray, items: [], epoch: 0}; trays.set(el, t); return t;
}
function drawTray(t) {
  t.tray.hidden = !t.items.length;
  t.tray.innerHTML = t.items.map((x, i) => `<span class="attachment-item">${x.uri ? imageHtml(x.uri, x.alt) : `<span class="attachment-wait">${x.error ? '添加失败' : '正在添加…'}</span>`}<span class="attachment-name">${escapeHtml(x.alt)}</span><button class="attachment-remove" type="button" data-remove-attachment="${i}" aria-label="移除图片：${escapeHtml(x.alt)}">×</button></span>`).join('');
  t.tray.onclick = e => { const b = e.target.closest('[data-remove-attachment]'); if (!b) return; t.items.splice(Number(b.dataset.removeAttachment), 1); drawTray(t); t.el.dispatchEvent(new Event('input', {bubbles: true})); };
  if (api) api.hydrateImages(t.tray);
}
export function restoreInput(el, raw = '') {
  if (!el) return; const t = trayFor(el); t.epoch++;
  t.items = imageTokens(raw).map(x => ({uri: x.src, alt: x.alt || '图片'}));
  el.value = t.items.length ? stripImages(raw) : String(raw || '');
  t.originalRaw = String(raw || ''); t.originalText = el.value; t.originalItems = JSON.stringify(t.items);
  delete el.dataset.uploading; drawTray(t);
}
export function inputValue(el) {
  if (!el) return ''; const t = trays.get(el); if (!t) return el.value;
  if (el.value === t.originalText && JSON.stringify(t.items) === t.originalItems) return t.originalRaw;
  const images = t.items.filter(x => x.uri).map(x => `![${x.alt.replace(/[\[\]\\]/g, '\\$&')}](${x.uri})`);
  return el.value + (images.length ? '\n\n' + images.join('\n') : '');
}
// Image Markdown typed or pasted as text moves into the tray.
function absorbTyped(el) {
  const found = imageTokens(el.value); if (!found.length) return;
  const t = trayFor(el); for (const x of found) t.items.push({uri: x.src, alt: x.alt || '图片'});
  el.value = stripImages(el.value); drawTray(t);
}
export function cardImages(card, node) {
  const all = [...imageTokens(node.t), ...imageTokens(node.a)], unique = all.filter((x, i) => all.findIndex(y => y.src === x.src) === i);
  if (!unique.length) return;
  const box = document.createElement('div'); box.className = 'node-images';
  box.innerHTML = unique.slice(0, 3).map(x => imageHtml(x.src, x.alt)).join('') + (unique.length > 3 ? `<span class="image-count">+${unique.length - 3}</span>` : '');
  card.appendChild(box);
}
function setupViewer() {
  const dlg = document.createElement('dialog'); dlg.className = 'image-viewer'; dlg.setAttribute('aria-label', '查看大图');
  dlg.innerHTML = '<div class="image-viewer-bar"><span class="image-viewer-title"></span><button type="button" class="btn image-size">原始尺寸</button><button type="button" class="btn image-close">关闭</button></div><div class="image-viewer-content"><img alt=""></div>';
  document.body.appendChild(dlg);
  let opener; const close = () => { if (dlg.open) dlg.close(); opener?.focus(); };
  dlg.querySelector('.image-close').onclick = close;
  dlg.querySelector('.image-size').onclick = () => { dlg.classList.toggle('actual-size'); dlg.querySelector('.image-size').textContent = dlg.classList.contains('actual-size') ? '适应窗口' : '原始尺寸'; };
  dlg.addEventListener('click', e => { if (e.target === dlg) close(); });
  dlg.addEventListener('cancel', e => { e.preventDefault(); close(); });
  document.addEventListener('click', e => {
    const b = e.target.closest('.image-open'); if (!b || b.disabled) return;
    e.preventDefault(); e.stopPropagation(); const img = b.querySelector('img'); if (!img?.src) return;
    opener = b; const big = dlg.querySelector('img'); big.src = img.src; big.alt = img.alt;
    dlg.querySelector('.image-viewer-title').textContent = img.alt || '图片'; dlg.classList.remove('actual-size'); dlg.querySelector('.image-size').textContent = '原始尺寸';
    dlg.showModal(); dlg.querySelector('.image-close').focus();
  }, true);
}
export function setupImageInputs(snap) {
  api = snap; setupViewer();
  let target; const picker = document.createElement('input');
  picker.type = 'file'; picker.accept = 'image/png,image/jpeg,image/gif,image/webp'; picker.multiple = true; picker.hidden = true; document.body.appendChild(picker);
  async function add(files, el) {
    if (!el || !files.length) return; const t = trayFor(el), epoch = t.epoch;
    el.dataset.uploading = 'true'; report('正在保存图片…');
    try {
      for (const file of files) {
        if (t.epoch !== epoch || !el.isConnected) return;
        const item = {alt: file.name || '图片'}; t.items.push(item); drawTray(t);
        try {
          if (file.size > 8 * 1024 * 1024) throw Error('单张图片不能超过 8 MB');
          const data = await new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(r.result.split(',')[1]); r.onerror = () => reject(Error('无法读取图片')); r.readAsDataURL(file); });
          const {uri} = await api.uploadImage(data); if (t.epoch !== epoch || !el.isConnected) return; item.uri = uri;
        } catch (e) { item.error = e.message; report('添加图片失败：' + e.message); }
        drawTray(t); el.dispatchEvent(new Event('input', {bubbles: true}));
      }
      if (!t.items.some(x => x.error)) report('图片已添加');
    } finally { if (t.epoch === epoch) delete el.dataset.uploading; }
  }
  picker.addEventListener('change', () => { const files = [...picker.files]; picker.value = ''; add(files, target); });
  document.addEventListener('click', async e => {
    const button = e.target.closest('[data-add-image]');
    if (button) { target = document.getElementById(button.dataset.addImage); if (target?.dataset.uploading) return; picker.click(); }
    if (e.target.closest('.image-retry')) api.hydrateImages(e.target.closest('.snap-image').parentElement);
    const link = e.target.closest('a[data-external-link]');
    if (link) { e.preventDefault(); const href = safeUrl(link.getAttribute('href')); if (!href) return; try { await api.openLink(href); } catch { report('链接未能打开，请稍后重试'); } }
  });
  document.addEventListener('paste', e => {
    if (!['q', 'eA', 'eT'].includes(e.target.id)) return;
    const files = [...(e.clipboardData?.files || [])].filter(f => f.type.startsWith('image/'));
    if (files.length) { e.preventDefault(); if (!e.target.dataset.uploading) add(files, e.target); }
  });
  // Dropping image files on the question box (or the edit form) attaches them there.
  document.addEventListener('drop', e => {
    const files = [...(e.dataTransfer?.files || [])].filter(f => f.type.startsWith('image/')); if (!files.length) return;
    const box = e.target.closest?.('textarea') || (e.target.closest?.('#askForm') ? document.getElementById('q') : null);
    if (!box || !['q', 'eA', 'eT'].includes(box.id)) return;
    e.preventDefault(); if (!box.dataset.uploading) add(files, box);
  });
  document.addEventListener('input', e => { if (['q', 'eA', 'eT'].includes(e.target.id)) absorbTyped(e.target); }, true);
  // Hold the question until every image has finished uploading.
  document.addEventListener('submit', e => {
    if ([...e.target.querySelectorAll('textarea')].some(a => a.dataset.uploading || trays.get(a)?.items.some(x => !x.uri))) {
      e.preventDefault(); e.stopImmediatePropagation(); report('请等图片添加完成；失败的图片可移除后再发送');
    }
  }, true);
}
