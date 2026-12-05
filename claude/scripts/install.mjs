#!/usr/bin/env node
// Registers the SnapDAG local server with the Claude desktop app (as the local MCP server
// "snapdag", which SnapDAG pages reach as `host:snapdag`).
//   node scripts/install.mjs              install or update
//   node scripts/install.mjs --uninstall  remove it
//   node scripts/install.mjs --dry-run    show what would change
//   node scripts/install.mjs --claude /path/to/claude   use this Claude Code
//   node scripts/install.mjs --with-api-key   also pass your ANTHROPIC_API_KEY to the server
import {readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync, accessSync, chmodSync, constants} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {homedir, platform} from 'node:os';
import {join, dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const NAME = 'snapdag';
const args = process.argv.slice(2);
const has = f => args.includes(f);
const opt = f => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : null; };
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const server = join(root, 'dist', 'server.mjs');
const say = (...m) => console.log(...m);
const die = m => { console.error('\n✗ ' + m + '\n'); process.exit(1); };

function configPath() {
  if (process.env.SNAPDAG_DESKTOP_CONFIG) return process.env.SNAPDAG_DESKTOP_CONFIG;
  const home = homedir();
  if (platform() === 'darwin') return join(home, 'Library', 'Application Support', 'Claude', 'claude_desktop_config.json');
  if (platform() === 'win32') return join(process.env.APPDATA || join(home, 'AppData', 'Roaming'), 'Claude', 'claude_desktop_config.json');
  return join(process.env.XDG_CONFIG_HOME || join(home, '.config'), 'Claude', 'claude_desktop_config.json');
}

function version(bin) {
  try { return execFileSync(bin, ['--version'], {encoding: 'utf8', timeout: 20000, stdio: ['ignore', 'pipe', 'pipe'], env: {...process.env, PATH: [dirname(process.execPath), process.env.PATH].join(platform() === 'win32' ? ';' : ':')}}).trim().split('\n')[0]; }
  catch { return null; }
}
function executable(p) { try { accessSync(p, constants.X_OK); return true; } catch { return false; } }

// Claude Code may live on a PATH only the login shell knows (nvm, Homebrew, ~/.local/bin).
function findClaude() {
  const given = opt('--claude') || process.env.SNAPDAG_CLAUDE_BIN;
  if (given) return resolve(given);
  const found = [];
  if (platform() !== 'win32') {
    for (const sh of [process.env.SHELL, '/bin/zsh', '/bin/bash'].filter(Boolean)) {
      try { const p = execFileSync(sh, ['-lic', 'command -v claude'], {encoding: 'utf8', timeout: 15000, stdio: ['ignore', 'pipe', 'ignore']}).trim().split('\n').pop(); if (p && p.startsWith('/')) found.push(p); } catch {}
    }
  } else {
    try { found.push(...execFileSync('where', ['claude'], {encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore']}).trim().split(/\r?\n/)); } catch {}
  }
  const home = homedir();
  found.push(join(home, '.local', 'bin', 'claude'), join(home, '.claude', 'local', 'claude'), '/opt/homebrew/bin/claude', '/usr/local/bin/claude', join(home, '.local', 'bin', 'claude.exe'));
  return found.find(p => existsSync(p) && (platform() === 'win32' || executable(p))) || null;
}

function readConfig(file) {
  if (!existsSync(file)) return {};
  const text = readFileSync(file, 'utf8');
  if (!text.trim()) return {};
  try { const c = JSON.parse(text); if (c && typeof c === 'object' && !Array.isArray(c)) return c; } catch {}
  die('Claude 桌面版的配置文件不是有效的 JSON，为了不弄坏它，这里没有改动：\n  ' + file + '\n请先修好或备份后删除它，再运行一次。');
}
function writeConfig(file, config) {
  if (has('--dry-run')) { say('\n（--dry-run：不写入）将要写入 ' + file + '：\n' + JSON.stringify(config, null, 2)); return; }
  mkdirSync(dirname(file), {recursive: true});
  // Configs often hold other servers' tokens: keep backups readable by you only.
  if (existsSync(file)) { const bak = file + '.bak-' + new Date().toISOString().replace(/[:.]/g, '-'); copyFileSync(file, bak); try { chmodSync(bak, 0o600); } catch {} say('已备份原配置：' + bak); }
  writeFileSync(file, JSON.stringify(config, null, 2) + '\n');
  if (JSON.stringify(config).includes('ANTHROPIC_API_KEY')) try { chmodSync(file, 0o600); } catch {}
}

const file = configPath();
const config = readConfig(file);

if (has('--uninstall')) {
  if (!config.mcpServers || !config.mcpServers[NAME]) { say('Claude 桌面版里没有 SnapDAG 本机服务，不用卸载。'); process.exit(0); }
  delete config.mcpServers[NAME];
  writeConfig(file, config);
  say('\n✓ 已从 Claude 桌面版移除 SnapDAG 本机服务。完全退出并重新打开 Claude 桌面版后生效。\n');
  process.exit(0);
}

const major = Number(process.versions.node.split('.')[0]);
if (major < 20) die(`需要 Node.js 20 或更新版本，当前是 ${process.versions.node}。`);
if (!existsSync(server)) die('找不到 dist/server.mjs。如果是从源码来的，先在 claude 目录运行 npm install && npm run build。');

const claude = findClaude();
if (!claude) die('找不到 Claude Code（claude 命令）。先安装 Claude Code（https://code.claude.com），在终端运行 claude 完成登录，再运行这个脚本；\n也可以用 --claude /完整/路径/claude 指定。');
const ver = version(claude);
if (!ver) die('找到了 ' + claude + '，但它运行失败。请在终端运行 `' + claude + ' --version` 检查。');

if (platform() === 'win32' && /\.(cmd|bat|ps1)$/i.test(claude)) die('这个 Claude Code 是脚本形式（' + claude + '），本机服务需要 claude.exe。请用官方安装程序安装 Claude Code，或用 --claude 指定 claude.exe。');

// Run the server from a copy outside Documents/Desktop/Downloads: macOS asks the Claude app for
// permission to read those folders, and a declined prompt would stop the server silently.
const home = join(homedir(), '.snapdag-claude');
const installed = join(home, 'server.mjs');
if (!has('--dry-run')) { mkdirSync(home, {recursive: true}); copyFileSync(server, installed); }

// Homebrew's real node path contains its version (…/Cellar/node/23.1.0/bin/node) and disappears on
// upgrade; its stable link (/opt/homebrew/bin/node) keeps working.
function stableNode() {
  const p = process.execPath;
  if (!p.includes('/Cellar/')) return p;
  for (const c of ['/opt/homebrew/bin/node', '/usr/local/bin/node']) {
    try { if (existsSync(c) && execFileSync(c, ['-p', 'process.versions.node'], {encoding: 'utf8', timeout: 10000}).trim().split('.')[0] === process.versions.node.split('.')[0]) return c; } catch {}
  }
  return p;
}
const node = stableNode();
const entry = {command: node, args: [installed], env: {SNAPDAG_CLAUDE_BIN: claude}};
for (const k of ['SNAPDAG_MODEL', 'SNAPDAG_SAFE_MODE', 'SNAPDAG_MAX_JOBS']) if (process.env[k]) entry.env[k] = process.env[k];
// The desktop app does not read your shell profile, so an API key exported there is not seen.
// Signing in with `claude` is the recommended way; --with-api-key copies the key into the config.
let keyNote = '';
if (has('--with-api-key')) {
  if (!process.env.ANTHROPIC_API_KEY) die('--with-api-key 需要当前终端里有 ANTHROPIC_API_KEY。');
  entry.env.ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;
  keyNote = '\n注意：你的 ANTHROPIC_API_KEY 已以明文写进上面的配置文件（文件权限已设为只有你能读）；不想这样就去掉 --with-api-key 重新运行，改用 claude 登录。';
} else if (process.env.ANTHROPIC_API_KEY) keyNote = '\n提示：你在终端里设置了 ANTHROPIC_API_KEY，但 Claude 桌面版启动本机服务时读不到它。请在终端运行 claude 登录；\n确实要用这个 API key 的话，加 --with-api-key 重新运行（会把它写进配置文件）。';
config.mcpServers = config.mcpServers && typeof config.mcpServers === 'object' ? config.mcpServers : {};
const before = JSON.stringify(config.mcpServers[NAME] || null);
config.mcpServers[NAME] = entry;
if (before === JSON.stringify(entry)) say('配置已是最新，没有改动：' + file);
else writeConfig(file, config);

say(`
✓ SnapDAG 本机服务已登记到 Claude 桌面版
  Node        ${node} (${process.versions.node})
  Claude Code ${claude} (${ver})
  服务        ${installed}（从 ${server} 复制）
  配置文件    ${file}

接下来：
  1. 确认 Claude Code 已登录：在终端运行 claude，按提示登录（或设置你自己的 ANTHROPIC_API_KEY）。
  2. 完全退出 Claude 桌面版（macOS 用 ⌘Q），再重新打开。
  3. 在 Claude 桌面版里打开你的 SnapDAG 页面，点右上角“刷新连接”。在“自定义”里，“回答来自”显示“本机 Claude”，就是在用本机 Claude。
     第一次用时，Claude 会请你允许页面使用本机服务 snapdag，点允许。

以后更新了 SnapDAG（重新构建过 dist/server.mjs），或换了 Node、Claude Code 的安装位置，重新运行一次这个脚本即可。${keyNote}
`);
