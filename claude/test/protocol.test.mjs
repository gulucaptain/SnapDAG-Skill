// End to end over MCP stdio, against the built dist/server.mjs, with a fake `claude`.
import test from 'node:test';
import assert from 'node:assert/strict';
import {chmodSync, mkdtempSync, readFileSync, existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';

const SERVER = fileURLToPath(new URL('../dist/server.mjs', import.meta.url));
const FAKE = fileURLToPath(new URL('./fake-claude.mjs', import.meta.url));
chmodSync(FAKE, 0o755);
const tmp = mkdtempSync(join(tmpdir(), 'snapdag-proto-'));

async function connect(extra = {}) {
  const transport = new StdioClientTransport({command: process.execPath, args: [SERVER], env: {...process.env, SNAPDAG_CLAUDE_BIN: FAKE, SNAPDAG_WORK_DIR: join(tmp, 'work'), ...extra}, stderr: 'pipe'});
  const client = new Client({name: 'test', version: '1'});
  await client.connect(transport);
  return {client, transport};
}
const payload = r => r.structuredContent;
async function until(client, jobId, ms = 8000) {
  const t0 = Date.now();
  for (;;) {
    const s = payload(await client.callTool({name: 'get_answer', arguments: {jobId}}));
    if (s.status !== 'running') return s;
    if (Date.now() - t0 > ms) throw Error('timeout');
    await new Promise(r => setTimeout(r, 50));
  }
}

test('serverInfo carries the SnapDAG logo', async () => {
  const {client} = await connect();
  const info = client.getServerVersion();
  assert.equal(info.title, 'SnapDAG');
  assert.equal(info.icons.length, 1);
  assert.equal(info.icons[0].mimeType, 'image/png');
  assert.equal(info.icons[0].src, 'data:image/png;base64,' + readFileSync(new URL('../assets/icon.png', import.meta.url)).toString('base64'));
  await client.close();
});

test('lists five tools with honest annotations', async () => {
  const {client} = await connect();
  const {tools} = await client.listTools();
  const by = Object.fromEntries(tools.map(t => [t.name, t]));
  assert.deepEqual(Object.keys(by).sort(), ['cancel_answer', 'fetch_image', 'get_answer', 'start_answer', 'status']);
  assert.equal(by.fetch_image.annotations.readOnlyHint, true);
  assert.equal(by.get_answer.annotations.readOnlyHint, true);
  assert.equal(by.status.annotations.readOnlyHint, true);
  assert.equal(by.cancel_answer.annotations.readOnlyHint, true);
  assert.equal(by.start_answer.annotations.readOnlyHint, true);
  assert.equal(by.start_answer.annotations.openWorldHint, true);
  await client.close();
});

test('status, answer, poll until done', async () => {
  const {client} = await connect();
  const st = payload(await client.callTool({name: 'status', arguments: {}}));
  assert.equal(st.claude.ok, true); assert.match(st.claude.version, /9\.9\.9/);
  const {jobId} = payload(await client.callTool({name: 'start_answer', arguments: {prompt: '问题', tier: 'quick'}}));
  assert.match(jobId, /^j[0-9a-f]{20}$/);
  const s = await until(client, jobId);
  assert.equal(s.status, 'done');
  assert.match(s.text, /^标题：SVG 动画/);
  assert.equal(s.searches, 1); assert.equal(s.fetches, 1);
  await client.close();
});

test('fetch_image refuses non-HTTPS and private addresses', async () => {
  const {client} = await connect();
  for (const url of ['http://example.com/a.png', 'https://127.0.0.1/a.png', 'https://10.0.0.1/a.png', 'https://user:pw@example.com/a.png']) {
    const r = await client.callTool({name: 'fetch_image', arguments: {url}});
    assert.equal(r.isError, true, url);
  }
  await client.close();
});

test('bad input and unknown jobs are tool errors, not crashes', async () => {
  const {client} = await connect();
  let r = await client.callTool({name: 'start_answer', arguments: {prompt: 'x', images: [{media_type: 'image/png', data: 'not base64!'}]}});
  assert.equal(r.isError, true);
  r = await client.callTool({name: 'get_answer', arguments: {jobId: 'jnope'}});
  assert.equal(r.isError, true); assert.match(r.content[0].text, /找不到/);
  r = await client.callTool({name: 'start_answer', arguments: {prompt: ''}});
  assert.equal(r.isError, true);
  r = await client.callTool({name: 'start_answer', arguments: {prompt: 'x', tier: 'turbo'}});
  assert.equal(r.isError, true);
  const st = payload(await client.callTool({name: 'status', arguments: {}}));
  assert.equal(st.server, 'snapdag', 'still alive');
  await client.close();
});

test('login errors come back on the job', async () => {
  const {client} = await connect({FAKE_MODE: 'login'});
  const {jobId} = payload(await client.callTool({name: 'start_answer', arguments: {prompt: 'q'}}));
  const s = await until(client, jobId);
  assert.equal(s.status, 'error'); assert.match(s.error, /还没有登录/);
  await client.close();
});

test('cancel stops the run; closing the server stops runs left behind', async () => {
  const pids = join(tmp, 'pids');
  const {client} = await connect({FAKE_MODE: 'slow', FAKE_PID_FILE: pids});
  const a = payload(await client.callTool({name: 'start_answer', arguments: {prompt: 'q'}})).jobId;
  const b = payload(await client.callTool({name: 'start_answer', arguments: {prompt: 'q'}})).jobId;
  await new Promise(r => setTimeout(r, 800));
  assert.equal(payload(await client.callTool({name: 'get_answer', arguments: {jobId: a}})).text, '标题：慢\n正在写');
  assert.equal(payload(await client.callTool({name: 'cancel_answer', arguments: {jobId: a}})).stopped, true);
  assert.equal(payload(await client.callTool({name: 'get_answer', arguments: {jobId: a}})).status, 'cancelled');
  assert.equal(payload(await client.callTool({name: 'get_answer', arguments: {jobId: b}})).status, 'running');
  const list = readFileSync(pids, 'utf8').trim().split('\n').map(Number);
  assert.equal(list.length, 2);
  await client.close();
  await new Promise(r => setTimeout(r, 900));
  for (const pid of list) assert.throws(() => process.kill(pid, 0), 'claude process ' + pid + ' is gone');
});

test('four at once: the fourth is refused', async () => {
  const {client} = await connect({FAKE_MODE: 'slow'});
  for (let i = 0; i < 3; i++) assert.ok(!(await client.callTool({name: 'start_answer', arguments: {prompt: 'q'}})).isError);
  const r = await client.callTool({name: 'start_answer', arguments: {prompt: 'q'}});
  assert.equal(r.isError, true); assert.match(r.content[0].text, /最多 3 个/);
  await client.close();
  assert.ok(existsSync(join(tmp, 'work')));
});
