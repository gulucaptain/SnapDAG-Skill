// SnapDAG local server for the Claude desktop app.
// The SnapDAG page reaches it as the host MCP server `host:snapdag` and asks questions through
// the user's own Claude Code, which brings Claude's built-in web search and page reading.
import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js';
import {StdioServerTransport} from '@modelcontextprotocol/sdk/server/stdio.js';
import {z} from 'zod';
import {Jobs} from './jobs.mjs';
import {runAnswer, claudeVersion, claudeBin, childEnv, tierSettings} from './claude.mjs';
import {VERSION, ICON} from './version.mjs';
import {downloadImage} from './remote-images.mjs';

const MAX_IMAGE_B64 = 4 * 1024 * 1024;
// A page's tool result carries about 1 MiB: a web image is returned as base64 up to 700 KiB raw.
const MAX_WEB_IMAGE = 700 * 1024;
function imageType(b) {
  const hex = b.subarray(0, 12).toString('hex');
  if (hex.startsWith('89504e47')) return 'image/png';
  if (hex.startsWith('ffd8ff')) return 'image/jpeg';
  if (hex.startsWith('474946')) return 'image/gif';
  if (hex.startsWith('52494646') && hex.slice(16, 24) === '57454250') return 'image/webp';
  return null;
}
const jobs = new Jobs({run: (input, on) => runAnswer(input, on), max: Number(process.env.SNAPDAG_MAX_JOBS) || 3});
let versionCache = null, versionAt = 0;

const ok = obj => ({content: [{type: 'text', text: JSON.stringify(obj)}], structuredContent: obj});
const fail = msg => ({content: [{type: 'text', text: msg}], isError: true});

// Clients that show server icons (MCP 2025-11-25 serverInfo.icons) display the SnapDAG logo.
const info = {name: 'snapdag', title: 'SnapDAG', version: VERSION};
if (ICON) info.icons = [{src: ICON, mimeType: 'image/png', sizes: ['128x128']}];
const server = new McpServer(info, {
  instructions: 'Local helper for the SnapDAG mind-map page in the Claude app. The page calls these tools itself; in a chat, only call `status`, and only when the user asks why SnapDAG cannot use local Claude.'
});

server.registerTool('status', {
  title: 'SnapDAG local status',
  description: 'Report whether the SnapDAG local server can reach Claude Code on this computer.',
  inputSchema: {},
  annotations: {readOnlyHint: true, openWorldHint: false}
}, async () => {
  if (!versionCache || Date.now() - versionAt > 60e3) { versionCache = await claudeVersion(claudeBin(), childEnv()); versionAt = Date.now(); }
  return ok({server: 'snapdag', version: VERSION, claude: versionCache, running: jobs.running(), effort: {quick: tierSettings('quick').effort, default: tierSettings('default').effort, complex: tierSettings('complex').effort}, model: tierSettings('default').model || 'Claude Code default'});
});

server.registerTool('start_answer', {
  title: 'Start a SnapDAG answer',
  description: 'For the SnapDAG page: start answering one question with local Claude Code (web search and page reading only, no file or shell access; none at all when web is false). Returns a jobId to poll with get_answer.',
  inputSchema: {
    prompt: z.string().min(1).max(600000),
    tier: z.enum(['quick', 'default', 'complex']).optional(),
    web: z.boolean().optional(),
    images: z.array(z.object({media_type: z.enum(['image/png', 'image/jpeg', 'image/webp', 'image/gif']), data: z.string().min(1)})).max(8).optional()
  },
  annotations: {readOnlyHint: true, openWorldHint: true}
}, async ({prompt, tier, web, images}) => {
  const imgs = images || [];
  if (imgs.reduce((n, im) => n + im.data.length, 0) > MAX_IMAGE_B64) return fail('图片太大');
  if (imgs.some(im => !/^[A-Za-z0-9+/]+={0,2}$/.test(im.data))) return fail('图片数据不是 base64');
  try { return ok({jobId: jobs.start({prompt, tier: tier || 'default', web: web !== false, images: imgs})}); }
  catch (e) { return fail(String(e && e.message || e)); }
});

server.registerTool('get_answer', {
  title: 'Read a SnapDAG answer',
  description: 'For the SnapDAG page: read the progress of an answer started with start_answer.',
  inputSchema: {jobId: z.string().min(1).max(64)},
  annotations: {readOnlyHint: true, openWorldHint: false}
}, async ({jobId}) => {
  const s = jobs.get(jobId);
  return s ? ok(s) : fail('找不到这个回答（本机服务可能重启过）');
});

server.registerTool('cancel_answer', {
  title: 'Stop a SnapDAG answer',
  description: 'For the SnapDAG page: stop an answer that is still being written.',
  inputSchema: {jobId: z.string().min(1).max(64)},
  // Only stops a Claude Code run this server started for the page; nothing on the computer changes.
  // Marked read-only so the app does not ask the user to confirm pressing Stop.
  annotations: {readOnlyHint: true, idempotentHint: true, openWorldHint: false}
}, async ({jobId}) => ok({stopped: jobs.cancel(jobId)}));

server.registerTool('fetch_image', {
  title: 'Load a web image for SnapDAG',
  description: 'For the SnapDAG page: download one image from a public HTTPS address (PNG, JPEG, WebP or GIF, up to 700 KiB) so the page can show and keep it. Private and local addresses are refused.',
  inputSchema: {url: z.string().url().max(2048)},
  annotations: {readOnlyHint: true, openWorldHint: true}
}, async ({url}) => {
  try {
    const bytes = await downloadImage(url, MAX_WEB_IMAGE);
    const type = imageType(bytes);
    if (!type) return fail('这个地址不是 PNG、JPEG、WebP 或 GIF 图片');
    return ok({media_type: type, data: bytes.toString('base64')});
  } catch (e) { return fail(String(e && e.message || e)); }
});

// Stop every running Claude Code process when the app closes this server.
let closing = false;
function shutdown(code = 0) { if (closing) return; closing = true; jobs.close(); setTimeout(() => process.exit(code), 300).unref(); }
process.stdin.on('end', () => shutdown(0));
process.stdin.on('close', () => shutdown(0));
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => shutdown(0));
process.on('exit', () => jobs.close());

await server.connect(new StdioServerTransport());
console.error(`[snapdag] local server ${VERSION} ready`);
