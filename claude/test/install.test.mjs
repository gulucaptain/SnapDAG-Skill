import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync, writeFileSync, readFileSync, copyFileSync, chmodSync, existsSync, readdirSync, statSync, realpathSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const INSTALL = fileURLToPath(new URL('../scripts/install.mjs', import.meta.url));
const FAKE = fileURLToPath(new URL('./fake-claude.mjs', import.meta.url));

function setup(config) {
  const dir = mkdtempSync(join(tmpdir(), 'snapdag-install-'));
  const claude = join(dir, 'claude'); copyFileSync(FAKE, claude); chmodSync(claude, 0o755);
  const cfg = join(dir, 'cfg.json'); if (config !== undefined) writeFileSync(cfg, config);
  const run = (...args) => spawnSync(process.execPath, [INSTALL, '--claude', claude, ...args], {encoding: 'utf8', env: {...process.env, HOME: join(dir, 'home'), SNAPDAG_DESKTOP_CONFIG: cfg, ANTHROPIC_API_KEY: ''}});
  return {dir, cfg, claude, run};
}

test('adds snapdag next to other servers and settings, with a backup', () => {
  const {dir, cfg, claude, run} = setup(JSON.stringify({mcpServers: {other: {command: 'x'}}, preferences: {a: 1}}));
  const r = run(); assert.equal(r.status, 0, r.stderr);
  const c = JSON.parse(readFileSync(cfg, 'utf8'));
  assert.deepEqual(c.mcpServers.other, {command: 'x'}); assert.deepEqual(c.preferences, {a: 1});
  // Homebrew's versioned path is swapped for its stable link; both run this node.
  assert.equal(realpathSync(c.mcpServers.snapdag.command), realpathSync(process.execPath));
  assert.equal(c.mcpServers.snapdag.args[0], join(dir, 'home', '.snapdag-claude', 'server.mjs'));
  assert.ok(existsSync(c.mcpServers.snapdag.args[0]), 'server copied out of the project folder');
  assert.equal(c.mcpServers.snapdag.env.SNAPDAG_CLAUDE_BIN, claude);
  assert.ok(!('ANTHROPIC_API_KEY' in c.mcpServers.snapdag.env));
  const bak = readdirSync(dir).find(f => f.startsWith('cfg.json.bak-'));
  assert.ok(bak); assert.equal(statSync(join(dir, bak)).mode & 0o777, 0o600);
});

test('second run changes nothing; uninstall removes only snapdag', () => {
  const {cfg, run} = setup('{"mcpServers":{"other":{"command":"x"}}}');
  run(); const once = readFileSync(cfg, 'utf8');
  assert.match(run().stdout, /没有改动/); assert.equal(readFileSync(cfg, 'utf8'), once);
  assert.equal(run('--uninstall').status, 0);
  assert.deepEqual(JSON.parse(readFileSync(cfg, 'utf8')), {mcpServers: {other: {command: 'x'}}});
});

test('creates a missing config; refuses to touch a broken one', () => {
  let s = setup(); assert.equal(s.run().status, 0); assert.ok(JSON.parse(readFileSync(s.cfg, 'utf8')).mcpServers.snapdag);
  s = setup('{oops'); const r = s.run();
  assert.equal(r.status, 1); assert.match(r.stderr, /不是有效的 JSON/); assert.equal(readFileSync(s.cfg, 'utf8'), '{oops');
});

test('dry run writes nothing; a broken claude is reported', () => {
  let s = setup('{}'); const r = s.run('--dry-run');
  assert.equal(r.status, 0); assert.match(r.stdout, /--dry-run/); assert.equal(readFileSync(s.cfg, 'utf8'), '{}');
  s = setup('{}');
  const bad = spawnSync(process.execPath, [INSTALL, '--claude', join(s.dir, 'missing')], {encoding: 'utf8', env: {...process.env, HOME: join(s.dir, 'home'), SNAPDAG_DESKTOP_CONFIG: s.cfg}});
  assert.equal(bad.status, 1); assert.match(bad.stderr, /运行失败/);
});

test('an API key is copied only on request, and then the file is private', () => {
  const s = setup('{}');
  const warn = spawnSync(process.execPath, [INSTALL, '--claude', s.claude], {encoding: 'utf8', env: {...process.env, HOME: join(s.dir, 'home'), SNAPDAG_DESKTOP_CONFIG: s.cfg, ANTHROPIC_API_KEY: 'sk-x'}});
  assert.match(warn.stdout, /读不到它/); assert.ok(!readFileSync(s.cfg, 'utf8').includes('sk-x'));
  const yes = spawnSync(process.execPath, [INSTALL, '--claude', s.claude, '--with-api-key'], {encoding: 'utf8', env: {...process.env, HOME: join(s.dir, 'home'), SNAPDAG_DESKTOP_CONFIG: s.cfg, ANTHROPIC_API_KEY: 'sk-x'}});
  assert.equal(yes.status, 0); assert.ok(readFileSync(s.cfg, 'utf8').includes('sk-x'));
  assert.equal(statSync(s.cfg).mode & 0o777, 0o600);
});
