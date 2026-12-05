// The built page and skill stay in step with the Claude edition they are made from.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
import {patchPage} from '../scripts/page.mjs';
import {patchSkill} from '../scripts/skill.mjs';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');
const upstream = read('../src/snapdag/app/index.html');
const built = read('../skills/snapdag/app/index.html');

test('built files are current (run npm run build after changing upstream)', () => {
  assert.equal(built, patchPage(upstream));
  assert.equal(read('../skills/snapdag/SKILL.md'), patchSkill(read('../src/snapdag/SKILL.md')));
});

test('styles, canvas and context code are untouched; scripts compile', () => {
  const css = h => [...h.matchAll(/<style>([\s\S]*?)<\/style>/g)].map(m => m[1]);
  assert.deepEqual(css(built), css(upstream));
  for (const [a, b] of [['/* ---------- canvas:', '/* ---------- side panel'], ['/* ---------- context', 'async function gatherImgs']]) {
    const part = upstream.slice(upstream.indexOf(a), upstream.indexOf(b));
    assert.ok(part.length > 1000 && built.includes(part), a);
  }
  for (const m of built.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Script(m[1]);
});

test('ids stay unique; the question bar has the + menu and no extra switches', () => {
  const ids = [...built.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ['bImg', 'plusMenu', 'miImg', 'segWeb', 'srcInfo']) assert.ok(ids.includes(id), id);
  assert.ok(!ids.includes('bLocal'));
  assert.match(built, /id="bChat" type="button" hidden/, 'copy-to-chat is hidden');
  assert.doesNotMatch(built, /复制到对话”/, 'no text points to the hidden button');
  assert.equal((built.match(/'host:snapdag'/g) || []).length, 1, 'one constant names the server');
});

test('the skill declares the local server and keeps the connector fallback', () => {
  const md = read('../skills/snapdag/SKILL.md');
  assert.match(md, /"server": "host:snapdag", "tools": \["status", "start_answer", "get_answer", "cancel_answer", "fetch_image"\]/);
  assert.match(md, /"server": "Parallel Search"/);
  assert.match(md, /node scripts\/install\.mjs/);
  assert.match(md, /^6\. 当前环境没有 Artifact 工具/m);
  assert.doesNotMatch(md, /点“复制到对话”|“联网”按钮|“本机”按钮/);
});

test('a changed upstream breaks the build loudly', () => {
  assert.throws(() => patchPage(upstream.replace('const MAXP = 3;', 'const MAXP = 4;')), /anchor not found/);
  assert.throws(() => patchPage(upstream + '\nconst MAXP = 3;'), /not unique/);
});

test('web images: a box in the source page, loaded and kept through the local server', () => {
  assert.match(upstream, /class="wimg" data-src=/);
  assert.match(upstream, /let webImages = null, keepWebImages = null;/);
  assert.match(built, /webImages = root =>/);
  assert.match(built, /keepWebImages = async text =>/);
  assert.match(built, /'fetch_image'/);
  const md = read('../skills/snapdag/SKILL.md');
  assert.match(md, /## 图片/);
  assert.match(md, /upload_asset/);
  assert.match(md, /\/_blob\/<opaque_id>/);
});
