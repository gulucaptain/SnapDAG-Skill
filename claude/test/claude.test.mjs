import test from 'node:test';
import assert from 'node:assert/strict';
import {chmodSync, readFileSync, mkdtempSync, existsSync, realpathSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const FAKE = fileURLToPath(new URL('./fake-claude.mjs', import.meta.url));
chmodSync(FAKE, 0o755);
const tmp = realpathSync(mkdtempSync(join(tmpdir(), 'snapdag-test-')));
process.env.SNAPDAG_WORK_DIR = join(tmp, 'work');
const {runAnswer, buildArgs, tierSettings, explain, userMessage, claudeVersion, childEnv} = await import('../server/claude.mjs');

function run(input, extraEnv = {}) {
  const events = [];
  return new Promise(resolve => {
    const env = {...process.env, SNAPDAG_CLAUDE_BIN: FAKE, ...extraEnv};
    const h = runAnswer({prompt: 'Q', tier: 'default', env, ...input}, ev => { events.push(ev); if (['done', 'error', 'cancelled'].includes(ev.type)) resolve({events, h, last: ev}); });
  });
}

test('streams text, reports searches and fetches, and returns the final message', async () => {
  const {events, last} = await run({});
  assert.equal(last.type, 'done');
  assert.equal(last.text, '标题：SVG 动画\n这是回答。\n\n### 来源\n- [Paper](https://example.com/paper)');
  assert.equal(last.costUsd, 0.0123);
  const tools = events.filter(e => e.type === 'tool');
  assert.deepEqual(tools, [{type: 'tool', kind: 'search', detail: 'SVG animation diffusion'}, {type: 'tool', kind: 'fetch', detail: 'https://example.com/paper'}], 'each tool once, subagent ignored');
  const texts = events.filter(e => e.type === 'text').map(e => e.text);
  assert.ok(texts.includes('我先查一下。'));
  assert.ok(!texts.some(t => t.includes('SUBAGENT')));
  assert.ok(texts.at(-1).startsWith('标题：SVG 动画'), 'text restarts for each message');
  assert.ok(texts.includes(''), 'the preamble is cleared when the next turn starts');
});

test('arguments: only web tools, no prompts, isolated, effort by tier, model only when set', async () => {
  const f = join(tmp, 'args.json');
  await run({tier: 'complex'}, {FAKE_ARGS_FILE: f, CLAUDECODE: '1'});
  const {args, cwd, env} = JSON.parse(readFileSync(f, 'utf8'));
  const val = k => args[args.indexOf(k) + 1];
  assert.equal(val('--tools'), 'WebSearch,WebFetch');
  assert.equal(val('--allowedTools'), 'WebSearch,WebFetch');
  assert.equal(val('--permission-mode'), 'dontAsk');
  assert.equal(val('--effort'), 'high');
  assert.equal(val('--input-format'), 'stream-json');
  for (const k of ['-p', '--safe-mode', '--strict-mcp-config', '--no-session-persistence', '--include-partial-messages', '--verbose']) assert.ok(args.includes(k), k);
  assert.ok(!args.includes('--model'));
  assert.ok(!args.includes('--dangerously-skip-permissions'));
  assert.equal(cwd, process.env.SNAPDAG_WORK_DIR);
  assert.equal(env.CLAUDECODE, null, 'nested-session marker removed');
  assert.deepEqual(tierSettings('nonsense'), {model: '', effort: 'medium'});
  assert.ok(buildArgs({model: 'sonnet', effort: 'low'}, {SNAPDAG_SAFE_MODE: '0'}).join(' ').includes('--model sonnet'));
  assert.ok(!buildArgs({model: '', effort: 'low'}, {SNAPDAG_SAFE_MODE: '0'}).includes('--safe-mode'));
  assert.equal(tierSettings('quick', {SNAPDAG_MODEL: 'opus'}).model, 'opus');
  const off = buildArgs({effort: 'low', web: false}, {});
  assert.equal(off[off.indexOf('--tools') + 1], ''); assert.ok(!off.includes('--allowedTools'));
  assert.match(off[off.indexOf('--system-prompt') + 1], /web access off/);
  const f2 = join(tmp, 'args-noweb.json');
  await run({web: false}, {FAKE_ARGS_FILE: f2});
  const a2 = JSON.parse(readFileSync(f2, 'utf8')).args;
  assert.equal(a2[a2.indexOf('--tools') + 1], '');
});

test('images and the prompt go in one stream-json user message', async () => {
  const line = JSON.parse(userMessage('hi', [{media_type: 'image/png', data: 'AAAA'}]));
  assert.equal(line.message.content[0].type, 'image');
  assert.equal(line.message.content[1].text, 'hi');
  const {last} = await run({prompt: 'x'.repeat(200000), images: [{media_type: 'image/png', data: 'AAAA'}, {media_type: 'image/jpeg', data: 'BBBB'}]}, {FAKE_MODE: 'echo'});
  assert.equal(last.type, 'done');
  assert.match(last.text, /图片 2 张；问题长度 200000/);
});

test('not logged in becomes a fixable message', async () => {
  const {last} = await run({}, {FAKE_MODE: 'login'});
  assert.equal(last.type, 'error');
  assert.match(last.message, /还没有登录/);
});

test('missing claude, crashes and runs without a result are errors', async () => {
  let r = await run({}, {SNAPDAG_CLAUDE_BIN: join(tmp, 'no-such-claude')});
  assert.equal(r.last.type, 'error'); assert.match(r.last.message, /找不到 Claude Code/);
  r = await run({}, {FAKE_MODE: 'crash'});
  assert.equal(r.last.type, 'error'); assert.match(r.last.message, /something broke/);
  r = await run({}, {FAKE_MODE: 'noresult'});
  assert.equal(r.last.type, 'error');
});

test('cancel stops the Claude Code process', async () => {
  const pidFile = join(tmp, 'pids-cancel');
  const events = [];
  const h = runAnswer({prompt: 'Q', env: {...process.env, SNAPDAG_CLAUDE_BIN: FAKE, FAKE_MODE: 'slow', FAKE_PID_FILE: pidFile}}, ev => events.push(ev));
  await new Promise(r => setTimeout(r, 600));
  const pid = Number(readFileSync(pidFile, 'utf8').trim());
  h.cancel();
  await new Promise(r => setTimeout(r, 400));
  assert.throws(() => process.kill(pid, 0), 'process is gone');
  assert.equal(events.at(-1).type, 'cancelled');
  assert.equal(events.filter(e => e.type === 'cancelled').length, 1);
});

test('retries once without effort; old Claude Code gets an update hint', async () => {
  const f = join(tmp, 'args-effort.json');
  const {last} = await run({}, {FAKE_MODE: 'effort', FAKE_ARGS_FILE: f});
  assert.equal(last.type, 'done');
  assert.ok(!JSON.parse(readFileSync(f, 'utf8')).args.includes('--effort'));
  const r = await run({}, {FAKE_MODE: 'oldcli'});
  assert.equal(r.last.type, 'error'); assert.match(r.last.message, /claude update/);
});

test('timeout stops a run that never ends', async () => {
  const {last} = await run({timeoutMs: 500}, {FAKE_MODE: 'slow'});
  assert.equal(last.type, 'error'); assert.match(last.message, /超过 1 分钟/);
});

test('version check and friendly errors', async () => {
  assert.deepEqual((await claudeVersion(FAKE, childEnv())).ok, true);
  assert.equal((await claudeVersion(join(tmp, 'nope'), childEnv())).error, 'not_found');
  assert.match(explain('Error: 429 rate limit'), /用量/);
  assert.doesNotMatch(explain('API Error: 404 not_found_error model: nope'), /找不到 Claude Code/);
  assert.match(explain('spawn /x/claude ENOENT'), /找不到 Claude Code/);
  assert.match(explain('OAuth token has expired'), /还没有登录/);
  assert.doesNotMatch(explain('fetch failed: https://example.com/oauth/docs 404'), /还没有登录/);
  assert.ok(childEnv({PATH: '/x'}).PATH.split(':').includes('/opt/homebrew/bin'));
  assert.ok(existsSync(process.env.SNAPDAG_WORK_DIR));
});
