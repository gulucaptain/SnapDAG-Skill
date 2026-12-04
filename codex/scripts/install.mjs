// Installs (or updates) SnapDAG in the Codex desktop app from this folder.
//   node scripts/install.mjs
// Environment:
//   SNAPDAG_DATA_DIR   where maps are stored (default: ~/.snapdag)
//   SNAPDAG_CODEX_BIN  the codex command (default: codex)
import {homedir} from 'node:os';
import {existsSync, mkdirSync, cpSync, rmSync, writeFileSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';

const root = fileURLToPath(new URL('../', import.meta.url));
const MARKETPLACE = 'snapdag-local', PLUGIN = 'snapdag-codex';
const codex = process.env.SNAPDAG_CODEX_BIN || 'codex';
const fail = message => { console.error('\n✗ ' + message); process.exit(1); };
const step = message => console.log('• ' + message);

// 1. Requirements
const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 13)) fail(`SnapDAG needs Node.js 22.13 or newer (found ${process.versions.node}). / 需要 Node.js 22.13 或更高版本。`);
const codexPath = codex.includes('/') ? codex : (spawnSync('sh', ['-c', 'command -v codex'], {encoding: 'utf8'}).stdout || '').trim();
if (spawnSync(codexPath || codex, ['--version'], {encoding: 'utf8'}).status !== 0) fail('The `codex` command was not found. Install the Codex CLI and run `codex login` first. / 找不到 codex 命令：请先安装 Codex CLI 并执行 codex login。');
if (!existsSync(join(root, 'dist/server.mjs')) || !existsSync(join(root, 'dist/app.html'))) fail('dist/ is missing. Run `npm ci && npm run build` first. / 缺少 dist/，请先运行 npm ci && npm run build。');

// 2. Data folder (kept outside the plugin, so updates never touch your maps)
const customData = process.env.SNAPDAG_DATA_DIR;
const dataDir = customData || join(homedir(), '.snapdag');
mkdirSync(dataDir, {recursive: true, mode: 0o700});
const legacy = join(root, 'data');
if (existsSync(join(legacy, 'snapdag.sqlite')) && !existsSync(join(dataDir, 'snapdag.sqlite'))) {
  // Early builds kept maps inside this folder. Copy them once, as a consistent snapshot.
  const {DatabaseSync} = await import('node:sqlite');
  const db = new DatabaseSync(join(legacy, 'snapdag.sqlite'));
  try { db.exec(`VACUUM INTO '${join(dataDir, 'snapdag.sqlite').replaceAll("'", "''")}'`); } finally { db.close(); }
  if (existsSync(join(legacy, 'assets'))) cpSync(join(legacy, 'assets'), join(dataDir, 'assets'), {recursive: true, force: false});
  step(`Copied your existing maps from ${legacy} to ${dataDir}`);
}
step(`Maps are stored in ${dataDir}`);

// 3. Plugin package: runtime files only, never data or development files
const bundle = join(root, '.plugin-package');
rmSync(bundle, {recursive: true, force: true});
mkdirSync(join(bundle, 'scripts'), {recursive: true});
for (const path of ['plugin.json', 'dist', 'skills', 'README.md', 'README.zh-CN.md', 'THIRD_PARTY_NOTICES.md']) if (existsSync(join(root, path))) cpSync(join(root, path), join(bundle, path), {recursive: true});
cpSync(join(root, 'scripts/launch.sh'), join(bundle, 'scripts/launch.sh'));
if (existsSync(join(root, '../LICENSE'))) cpSync(join(root, '../LICENSE'), join(bundle, 'LICENSE'));
// Codex starts plugins with a minimal PATH: pin the Node.js and codex this installer found.
const mcp = JSON.parse(readFileSync(join(root, 'mcp.json'), 'utf8'));
mcp.mcpServers.snapdag.env = {SNAPDAG_NODE: process.execPath, ...(codexPath ? {SNAPDAG_CODEX_BIN: codexPath} : {}), ...(customData ? {SNAPDAG_DATA_DIR: dataDir} : {})};
writeFileSync(join(bundle, 'mcp.json'), JSON.stringify(mcp, null, 2) + '\n');

// 4. Local marketplace pointing at the package
mkdirSync(join(root, '.agents/plugins'), {recursive: true});
writeFileSync(join(root, '.agents/plugins/marketplace.json'), JSON.stringify({
  name: MARKETPLACE,
  interface: {displayName: 'SnapDAG (local)'},
  plugins: [{name: PLUGIN, source: {source: 'local', path: './.plugin-package'}, policy: {installation: 'AVAILABLE', authentication: 'ON_INSTALL'}, category: 'Productivity'}]
}, null, 2) + '\n');

// 5. Register with Codex. Removing first lets a moved folder or a new version take over cleanly.
spawnSync(codex, ['plugin', 'marketplace', 'remove', MARKETPLACE], {cwd: root, stdio: 'ignore'});
for (const args of [['plugin', 'marketplace', 'add', root], ['plugin', 'add', `${PLUGIN}@${MARKETPLACE}`, '--json']]) {
  const r = spawnSync(codex, args, {cwd: root, stdio: 'inherit'});
  if (r.status !== 0) fail(`\`${codex} ${args.join(' ')}\` failed. See the message above. / 上面的命令执行失败，请查看提示。`);
}
console.log('\n✓ SnapDAG is installed. Restart the Codex app, then choose SnapDAG in a chat (or ask Codex to "open SnapDAG").');
console.log('✓ 安装完成。重启 Codex 后，在聊天中选择 SnapDAG，或对 Codex 说“打开 SnapDAG”。');
