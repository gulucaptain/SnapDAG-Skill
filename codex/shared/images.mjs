// Markdown images and links shared by the panel and the plugin backend.
export const assetPattern = /^snapdag-asset:\/\/([a-f0-9]{64}\.(?:png|jpg|gif|webp))$/;
export const escapeHtml = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

// Inline images ![alt](src) and links [text](href) outside code. Destinations may use
// angle brackets or balanced parentheses.
export function referenceTokens(text) {
  const out = []; let fenced = false, offset = 0;
  for (const line of String(text || '').split('\n')) {
    if (/^\s*```/.test(line)) { fenced = !fenced; offset += line.length + 1; continue; }
    if (!fenced) for (let i = 0; i < line.length; i++) {
      if (line[i] === '\\') { i++; continue; }
      if (line[i] === '`') { const end = line.indexOf('`', i + 1); if (end >= 0) { i = end; continue; } }
      const image = line.startsWith('![', i);
      if (!image && line[i] !== '[') continue;
      const labelStart = i + (image ? 2 : 1); let j = labelStart;
      for (; j < line.length; j++) { if (line[j] === '\\') { j++; continue; } if (line[j] === ']') break; }
      if (line.slice(j, j + 2) !== '](') continue;
      const alt = line.slice(labelStart, j).replace(/\\([\[\]\\])/g, '$1'); let k = j + 2, start = k, src;
      if (line[k] === '<') { start = ++k; k = line.indexOf('>', k); if (k < 0) continue; src = line.slice(start, k++); }
      else {
        let depth = 0;
        for (; k < line.length; k++) { if (line[k] === '\\') { k++; continue; } if (line[k] === '(') depth++; if (line[k] === ')') { if (!depth) break; depth--; } if (!depth && /\s/.test(line[k])) break; }
        src = line.slice(start, k);
      }
      const tail = line.slice(k).match(/^\s*(?:"[^"]*"|'[^']*')?\s*\)/); if (!tail || !src) continue;
      const end = k + tail[0].length; out.push({image, start: offset + i, end: offset + end, alt, src: src.replace(/\\([()\\])/g, '$1')}); i = end - 1;
    }
    offset += line.length + 1;
  }
  return out;
}
export const imageTokens = text => referenceTokens(text).filter(t => t.image);

// Only plain web links, never javascript:, data: or credentials.
export function safeUrl(value) {
  try { const u = new URL(value); return ['https:', 'http:'].includes(u.protocol) && !u.username && !u.password ? u.href : null; } catch { return null; }
}
export function stripImages(text) {
  let s = String(text || ''); for (const t of imageTokens(s).reverse()) s = s.slice(0, t.start) + s.slice(t.end); return s.trim();
}
// Text without image markup; links keep their label. Used for titles and card previews.
export function plainText(text) {
  let s = String(text || ''); for (const t of referenceTokens(s).reverse()) s = s.slice(0, t.start) + (t.image ? '' : t.alt) + s.slice(t.end); return s;
}
// Saved attachments and web images load through the plugin (which downloads web images safely).
export function imageHtml(src, alt = '图片') {
  const label = escapeHtml(alt || '图片');
  return assetPattern.test(src) || safeUrl(src) && /^https:/i.test(src)
    ? `<span class="snap-image" data-image="${escapeHtml(src)}"><button class="image-open" type="button" aria-label="放大图片：${label}" disabled><img alt="${label}" hidden></button><span class="image-note">图片加载中…</span><button class="btn image-retry" type="button" hidden>重试图片</button></span>`
    : '<span class="image-note">图片未能读取，请重新添加。</span>';
}
export function renderInline(text) {
  const s = String(text || ''), refs = new Map(referenceTokens(s).map(t => [t.start, t])); let html = '';
  for (let i = 0; i < s.length;) {
    const token = refs.get(i);
    if (token) {
      const href = safeUrl(token.src);
      html += token.image ? imageHtml(token.src, token.alt) : href ? `<a href="${escapeHtml(href)}" data-external-link target="_blank" rel="noopener noreferrer">${escapeHtml(token.alt || href)}</a>` : escapeHtml(token.alt);
      i = token.end; continue;
    }
    if (s[i] === '`') { const end = s.indexOf('`', i + 1); if (end > i) { html += '<code>' + escapeHtml(s.slice(i + 1, end)) + '</code>'; i = end + 1; continue; } }
    if (s.startsWith('**', i)) { const end = s.indexOf('**', i + 2); if (end > i + 2) { html += '<b>' + renderInline(s.slice(i + 2, end)) + '</b>'; i = end + 2; continue; } }
    const bare = s.slice(i).match(/^https?:\/\/[^\s<>]+/);
    if (bare) {
      let url = bare[0].replace(/[.,;!?。，；！？]+$/, '');
      while (url.endsWith(')') && (url.match(/\)/g) || []).length > (url.match(/\(/g) || []).length) url = url.slice(0, -1);
      const href = safeUrl(url);
      if (href) { html += `<a href="${escapeHtml(href)}" data-external-link target="_blank" rel="noopener noreferrer">${escapeHtml(url)}</a>`; i += url.length; continue; }
    }
    html += escapeHtml(s[i++]);
  }
  return html;
}
