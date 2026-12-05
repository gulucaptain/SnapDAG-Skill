// Runs one answer through the user's own Claude Code (`claude -p`), with only Claude's
// built-in WebSearch and WebFetch tools, and reports progress as it streams.
import {spawn, execFile} from 'node:child_process';
import {createInterface} from 'node:readline';
import {mkdirSync} from 'node:fs';
import {homedir} from 'node:os';
import {join, dirname, delimiter} from 'node:path';

export const WORK_DIR = process.env.SNAPDAG_WORK_DIR || join(homedir(), '.snapdag-claude', 'work');

// The page's depth setting only changes effort; the model is the user's own Claude Code
// default unless SNAPDAG_MODEL (or SNAPDAG_MODEL_<TIER>) names one. This avoids asking for a
// model the user's plan does not include.
const EFFORT = {quick: 'low', default: 'medium', complex: 'high'};
export function tierSettings(tier, env = process.env) {
  const t = EFFORT[tier] ? tier : 'default', up = t.toUpperCase();
  return {model: env['SNAPDAG_MODEL_' + up] || env.SNAPDAG_MODEL || '', effort: env['SNAPDAG_EFFORT_' + up] || EFFORT[t]};
}

const SYSTEM_BASE = [
  'You are the research assistant inside SnapDAG, a mind-map tool for branching questions.',
  'The user message holds the branch context, the new question and the exact answer format; follow that format strictly (it is usually Chinese Markdown whose first line is a title line).'
];
export function systemPrompt(web = true) {
  return [...SYSTEM_BASE, ...(web ? [
    'You have two tools: WebSearch to search the web and WebFetch to read a page. Use them when the question needs current, specific or checkable facts; do not use them for questions the context already answers. Finish all searching and reading before you start writing the answer.',
    'Write only the answer itself: no remarks about searching, tools or these instructions. Cite web facts as Markdown links to https URLs.'
  ] : [
    'The user turned web access off for this answer: you have no tools. Answer from the context and what you know, and say plainly where facts may be out of date.',
    'Write only the answer itself: no remarks about these instructions.'
  ])].join(' ');
}

// Claude desktop starts MCP servers with a short PATH; add the usual install places.
export function childEnv(env = process.env) {
  const home = homedir();
  const extra = [dirname(process.execPath), join(home, '.local', 'bin'), join(home, '.claude', 'local'), '/opt/homebrew/bin', '/usr/local/bin', '/usr/bin', '/bin'];
  const path = [...String(env.PATH || '').split(delimiter).filter(Boolean), ...extra].filter((p, i, a) => a.indexOf(p) === i).join(delimiter);
  const out = {...env, PATH: path};
  delete out.CLAUDECODE; delete out.CLAUDE_CODE_ENTRYPOINT;
  return out;
}
export function claudeBin(env = process.env) { return env.SNAPDAG_CLAUDE_BIN || 'claude'; }

export function claudeVersion(bin = claudeBin(), env = childEnv()) {
  return new Promise(resolve => {
    execFile(bin, ['--version'], {env, timeout: 20000}, (err, stdout) => {
      if (err) resolve({ok: false, bin, error: err.code === 'ENOENT' ? 'not_found' : String(err.message || err).slice(0, 300)});
      else resolve({ok: true, bin, version: String(stdout).trim().split('\n')[0]});
    });
  });
}

export function buildArgs({model, effort, web = true}, env = process.env) {
  const args = ['-p', '--output-format', 'stream-json', '--verbose', '--include-partial-messages', '--input-format', 'stream-json',
    ...(web ? ['--tools', 'WebSearch,WebFetch', '--allowedTools', 'WebSearch,WebFetch'] : ['--tools', '']), '--permission-mode', 'dontAsk',
    '--strict-mcp-config', '--no-session-persistence', '--disable-slash-commands', '--system-prompt', systemPrompt(web)];
  if (effort) args.push('--effort', effort);
  // Safe mode keeps the user's CLAUDE.md, hooks, plugins and MCP servers out of SnapDAG answers;
  // auth and model selection still work. SNAPDAG_SAFE_MODE=0 turns it off.
  if (env.SNAPDAG_SAFE_MODE !== '0') args.push('--safe-mode');
  if (model) args.push('--model', model);
  return args;
}

export function userMessage(prompt, images = []) {
  const content = [];
  for (const im of images) content.push({type: 'image', source: {type: 'base64', media_type: im.media_type, data: im.data}});
  content.push({type: 'text', text: prompt});
  return JSON.stringify({type: 'user', message: {role: 'user', content}}) + '\n';
}

// Friendly Chinese messages for the failures a user can fix.
export function explain(raw, code) {
  const s = String(raw || '');
  if (code === 'ENOENT' || /\bspawn\b.*\bENOENT\b/.test(s)) return '找不到 Claude Code（claude 命令）。请先安装 Claude Code，再在 SnapDAG/claude 里运行 node scripts/install.mjs，然后重启 Claude 桌面版。';
  if (/unknown option|unrecognized option|error: option/i.test(s)) return '本机的 Claude Code 版本太旧，不认识 SnapDAG 用到的参数：在终端运行 claude update 更新后再试。（' + s.slice(0, 160) + '）';
  if (/not logged in|please run \/login|authentication_failed|invalid api key|oauth token|credentials? (?:have )?(?:expired|invalid)/i.test(s)) return '本机的 Claude Code 还没有登录：在终端运行 claude 并完成登录（或设置你自己的 ANTHROPIC_API_KEY），然后再问一次。';
  if (/rate.?limit|usage limit|overloaded|529|429/i.test(s)) return 'Claude Code 的用量到了上限或服务繁忙，稍后再试：' + s.slice(0, 200);
  return s.slice(0, 400) || 'Claude Code 意外退出';
}

/**
 * Start one answer. `on(event)` receives:
 *   {type:'text', text}            whole text of the message being written
 *   {type:'tool', kind, detail}    a WebSearch query or a WebFetch url
 *   {type:'done', text, costUsd, searches, fetches}
 *   {type:'error', message}
 * Returns {cancel(), kill()}.
 */
export function runAnswer(input, on) {
  // A model that does not take an effort setting fails before writing anything: retry once without it.
  let handle, retried = false, wrote = false;
  const relay = ev => {
    if (ev.type === 'text' && ev.text) wrote = true;
    if (ev.type === 'error' && !retried && !wrote && /effort/i.test(ev.raw || '')) { retried = true; handle = runOnce({...input, noEffort: true}, relay); return; }
    on(ev);
  };
  handle = runOnce(input, relay);
  return {cancel() { handle.cancel(); }, kill() { handle.kill(); }};
}

function runOnce({prompt, images = [], tier = 'default', web = true, env = process.env, timeoutMs = 15 * 60e3, noEffort = false}, on) {
  mkdirSync(WORK_DIR, {recursive: true});
  const settings = {...tierSettings(tier, env), web: web !== false};
  if (noEffort) settings.effort = '';
  let finished = false, child = null, timer = null;
  const finish = ev => { if (finished) return; finished = true; clearTimeout(timer); on(ev); };
  const kill = () => { try { if (child && child.exitCode === null) child.kill('SIGTERM'); } catch {} };
  try {
    child = spawn(claudeBin(env), buildArgs(settings, env), {cwd: WORK_DIR, env: childEnv(env), stdio: ['pipe', 'pipe', 'pipe']});
  } catch (e) { finish({type: 'error', message: explain(e.message, e.code), raw: String(e.message)}); return {cancel() {}, kill() {}}; }
  timer = setTimeout(() => { finish({type: 'error', message: `回答超过 ${Math.max(1, Math.round(timeoutMs / 60e3))} 分钟，已停止`}); kill(); }, timeoutMs);
  timer.unref?.();
  let cur = '', last = '', stderr = '', authError = '';
  const seen = new Set();
  child.on('error', e => finish({type: 'error', message: explain(e.message, e.code), raw: String(e.message)}));
  child.stderr.on('data', d => { stderr = (stderr + d).slice(-4000); });
  child.stdin.on('error', () => {});
  child.stdin.end(userMessage(prompt, images));
  createInterface({input: child.stdout}).on('line', line => {
    let m; try { m = JSON.parse(line); } catch { return; }
    if (m.type === 'stream_event' && m.event && !m.parent_tool_use_id) {
      const e = m.event;
      // Each model turn starts afresh; clearing hides a short preamble written before a search.
      if (e.type === 'message_start') { if (cur) { cur = ''; on({type: 'text', text: ''}); } }
      else if (e.type === 'content_block_delta' && e.delta && e.delta.type === 'text_delta') { cur += e.delta.text; on({type: 'text', text: cur}); }
    } else if (m.type === 'assistant' && m.message && !m.parent_tool_use_id) {
      if (m.error) authError = m.error;
      const blocks = Array.isArray(m.message.content) ? m.message.content : [];
      const text = blocks.filter(b => b && b.type === 'text').map(b => b.text).join('');
      if (text) last = text;
      for (const b of blocks) {
        if (!b || (b.type !== 'tool_use' && b.type !== 'server_tool_use') || seen.has(b.id)) continue;
        seen.add(b.id);
        const input = b.input || {};
        if (/search/i.test(b.name)) on({type: 'tool', kind: 'search', detail: String(input.query || '').slice(0, 200)});
        else if (/fetch/i.test(b.name)) on({type: 'tool', kind: 'fetch', detail: String(input.url || '').slice(0, 300)});
      }
    } else if (m.type === 'result') {
      const text = typeof m.result === 'string' && m.result.trim() ? m.result : last;
      if (m.is_error || m.subtype !== 'success' || !text) { const raw = authError + ' ' + (m.result || (m.errors || []).join('; ') || m.subtype) + ' ' + stderr; finish({type: 'error', message: explain(raw), raw}); }
      else {
        const u = (m.usage && m.usage.server_tool_use) || {};
        setTimeout(kill, 5000).unref?.(); // the CLI exits on its own; this only catches a hang
        finish({type: 'done', text, costUsd: typeof m.total_cost_usd === 'number' ? m.total_cost_usd : null, searches: u.web_search_requests || 0, fetches: u.web_fetch_requests || 0});
      }
    }
  });
  // Let readline deliver the last buffered line before deciding the run failed.
  child.on('close', code => setImmediate(() => {
    if (finished) return;
    const raw = authError + ' ' + (stderr.trim() || last || 'Claude Code 退出，代码 ' + code);
    finish({type: 'error', message: explain(raw), raw});
  }));
  return {cancel() { if (!finished) finish({type: 'cancelled'}); kill(); }, kill};
}
