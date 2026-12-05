#!/usr/bin/env node
// Stands in for `claude -p --output-format stream-json ...` in tests. FAKE_MODE picks a script.
import {appendFileSync, writeFileSync} from 'node:fs';

const mode = process.env.FAKE_MODE || 'ok';
if (process.argv.includes('--version')) {
  if (mode === 'noversion') { process.stderr.write('boom'); process.exit(2); }
  console.log('9.9.9 (Claude Code)'); process.exit(0);
}
if (process.env.FAKE_ARGS_FILE) writeFileSync(process.env.FAKE_ARGS_FILE, JSON.stringify({args: process.argv.slice(2), cwd: process.cwd(), env: {CLAUDECODE: process.env.CLAUDECODE || null, PATH: process.env.PATH}}));
if (process.env.FAKE_PID_FILE) appendFileSync(process.env.FAKE_PID_FILE, process.pid + '\n');

const out = o => process.stdout.write(JSON.stringify(o) + '\n');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const sid = 'fake-session';
let input = '';
process.stdin.on('data', d => { input += d; });
process.stdin.on('end', async () => {
  const msg = JSON.parse(input.trim().split('\n')[0]);
  const content = msg.message.content;
  const text = content.filter(b => b.type === 'text').map(b => b.text).join('');
  const images = content.filter(b => b.type === 'image').length;
  out({type: 'system', subtype: 'init', session_id: sid, tools: ['WebFetch', 'WebSearch']});
  const say = async (full, chunk = 6) => {
    out({type: 'stream_event', event: {type: 'message_start', message: {}}, parent_tool_use_id: null, session_id: sid});
    for (let i = 0; i < full.length; i += chunk) { out({type: 'stream_event', event: {type: 'content_block_delta', index: 0, delta: {type: 'text_delta', text: full.slice(i, i + chunk)}}, parent_tool_use_id: null, session_id: sid}); await sleep(2); }
  };
  if (mode === 'login') {
    out({type: 'assistant', message: {role: 'assistant', content: [{type: 'text', text: 'Not logged in · Please run /login'}]}, error: 'authentication_failed', parent_tool_use_id: null, session_id: sid});
    out({type: 'result', subtype: 'success', is_error: true, result: 'Not logged in · Please run /login', session_id: sid});
    process.exit(1);
  }
  if (mode === 'effort' && process.argv.includes('--effort')) { process.stderr.write('Error: effort is not supported for this model'); process.exit(1); }
  if (mode === 'oldcli') { process.stderr.write("error: unknown option '--safe-mode'"); process.exit(1); }
  if (mode === 'crash') { process.stderr.write('fatal: something broke'); process.exit(3); }
  if (mode === 'slow') { await say('标题：慢\n正在写'); await sleep(60000); process.exit(0); }
  if (mode === 'noresult') { await say('标题：半截\n写了一半'); process.exit(0); }
  if (mode === 'echo' || mode === 'effort') {
    const ans = `标题：回声\n图片 ${images} 张；问题长度 ${text.length}`;
    await say(ans); out({type: 'assistant', message: {role: 'assistant', content: [{type: 'text', text: ans}]}, parent_tool_use_id: null, session_id: sid});
    out({type: 'result', subtype: 'success', is_error: false, result: ans, total_cost_usd: 0, usage: {server_tool_use: {web_search_requests: 0, web_fetch_requests: 0}}, session_id: sid});
    return;
  }
  // ok: a short preamble, a search, a fetch, a subagent line that must be ignored, then the answer.
  await say('我先查一下。');
  out({type: 'assistant', message: {role: 'assistant', content: [{type: 'text', text: '我先查一下。'}, {type: 'tool_use', id: 'tu1', name: 'WebSearch', input: {query: 'SVG animation diffusion'}}]}, parent_tool_use_id: null, session_id: sid});
  out({type: 'assistant', message: {role: 'assistant', content: [{type: 'tool_use', id: 'tu1', name: 'WebSearch', input: {query: 'SVG animation diffusion'}}]}, parent_tool_use_id: null, session_id: sid});
  out({type: 'user', message: {role: 'user', content: [{type: 'tool_result', tool_use_id: 'tu1', content: 'results'}]}, parent_tool_use_id: null, session_id: sid});
  out({type: 'stream_event', event: {type: 'content_block_delta', index: 0, delta: {type: 'text_delta', text: 'SUBAGENT NOISE'}}, parent_tool_use_id: 'tu1', session_id: sid});
  out({type: 'assistant', message: {role: 'assistant', content: [{type: 'tool_use', id: 'tu2', name: 'WebFetch', input: {url: 'https://example.com/paper', prompt: 'summary'}}]}, parent_tool_use_id: null, session_id: sid});
  const ans = '标题：SVG 动画\n这是回答。\n\n### 来源\n- [Paper](https://example.com/paper)';
  await say(ans);
  out({type: 'assistant', message: {role: 'assistant', content: [{type: 'text', text: ans}]}, parent_tool_use_id: null, session_id: sid});
  // The final line has no trailing newline, as a pipe may deliver it.
  process.stdout.write(JSON.stringify({type: 'result', subtype: 'success', is_error: false, result: ans, total_cost_usd: 0.0123, usage: {server_tool_use: {web_search_requests: 0, web_fetch_requests: 0}}, session_id: sid}));
});
