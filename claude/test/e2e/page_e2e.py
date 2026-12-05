# Browser test of the built page with a simulated Claude app (window.claude) and local server.
# Dev only:  pip install playwright && playwright install chromium && python3 test/e2e/page_e2e.py
import asyncio, json, os, sys
from playwright.async_api import async_playwright

PAGE = 'file://' + os.path.abspath(os.path.join(os.path.dirname(__file__), '../../skills/snapdag/app/index.html'))

MOCK = r"""
window.__log = []; window.__cfg = window.__cfg || {};
const C = window.__cfg;
const err = (code, message) => Object.assign(new Error(message || code), {code});
const jobs = {};
const host = {
  status: () => ({server: 'snapdag', claude: C.statusBad ? {ok: false, error: 'not_found'} : {ok: true, version: '9.9.9 (Claude Code)'}}),
  start_answer: (i) => {
    if (C.startErr) throw err(C.startErr, C.startErr === 'tool_error' ? '本机同时最多 3 个回答，等一个完成再问' : C.startErr);
    const id = 'j' + Object.keys(jobs).length; jobs[id] = {n: 0, i, cancelled: false}; window.__lastStart = i; return {jobId: id};
  },
  get_answer: ({jobId}) => {
    const j = jobs[jobId]; if (!j) throw err('tool_error', '找不到');
    if (C.flaky && !j.flaked) { j.flaked = true; throw Object.assign(err('server_unavailable', 'busy'), {retryable: true}); }
    if (j.cancelled) return {status: 'cancelled', text: '标题：本机\n写到一半'};
    j.n++;
    if (C.jobErr && j.n >= 2) return {status: 'error', error: C.jobErr, text: ''};
    if (C.slow) return {status: 'running', text: '标题：本机\n写到一半', activity: '正在写回答…'};
    if (j.n === 1) return {status: 'running', text: '', activity: '正在搜索：svg animation', searches: 1};
    if (j.n === 2) return {status: 'running', text: '标题：本机回答\n正在', activity: '正在写回答…', searches: 1, fetches: 1};
    return {status: 'done', text: '标题：本机回答\n这是本机的回答（图片 ' + (j.i.images || []).length + ' 张）。\n\n### 来源\n- [P](https://example.com)', searches: 1, fetches: 1};
  },
  cancel_answer: ({jobId}) => { jobs[jobId].cancelled = true; window.__cancelled = (window.__cancelled || 0) + 1; return {stopped: true}; }
};
window.claude = {use: async (k) => {
  if (k === 'sample') {
    const f = async (input, opt) => {
      window.__log.push('sample'); window.__samplePrompt = input; window.__sampleTools = !!opt.tools;
      const text = '标题：页面回答\n这是页面内的回答。'; opt.onText && opt.onText({text, delta: text}); return {text, truncated: false};
    };
    f.limits = async () => ({images: {maxCount: 4, maxInputBytes: 5e6, mediaTypes: ['image/png', 'image/jpeg', 'image/webp', 'image/gif']}});
    return f;
  }
  if (k === 'mcp') return {
    listTools: async (s) => {
      const all = [];
      if (C.host) all.push({server: 'host:snapdag', authStatus: 'unknown', tools: ['status', 'start_answer', 'get_answer', 'cancel_answer'].map(name => ({name}))});
      if (C.parallel) all.push({server: 'Parallel Search', authStatus: 'connected', tools: [{name: 'web_search'}]});
      return {servers: s ? all.filter(x => x.server === s) : all};
    },
    callTool: async (server, tool, input, o) => {
      window.__log.push(server + ':' + tool);
      if (server === 'host:snapdag') { if (C.hostDown) throw err('server_not_connected'); const r = host[tool](input); return {content: [], structuredContent: r, payload: r}; }
      return {content: [{type: 'text', text: 'web result'}], payload: 'web result'};
    }
  };
  return null;
}};
"""

async def scenario(name, cfg, steps):
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(); errors = []
        pg.on('pageerror', lambda e: errors.append(str(e)))
        await pg.add_init_script('window.__cfg = ' + json.dumps(cfg) + ';' + MOCK)
        await pg.goto(PAGE); await pg.wait_for_timeout(600)
        try:
            await steps(pg)
            assert not errors, errors
            print('ok  ', name)
        except AssertionError as e:
            print('FAIL', name, e); await pg.screenshot(path='/tmp/e2e-' + name + '.png'); return False
        finally:
            await b.close()
        return True

ev = lambda pg, js: pg.evaluate(js)
STATE = "({status: document.getElementById('status').textContent, log: window.__log, src: document.getElementById('srcInfo').textContent, web: document.getElementById('bWeb').hidden, chat: document.getElementById('bChat').hidden, plus: document.getElementById('bImg').hidden, menu: document.getElementById('plusMenu').hidden, md: (document.querySelector('#detail .md') || {}).textContent || '', start: window.__lastStart || null, cancelled: window.__cancelled || 0, sampleTools: window.__sampleTools || false, samplePrompt: window.__samplePrompt || ''})"

async def ask(pg, q='最近 SVG 动画有哪些新论文？', wait=3500):
    await pg.fill('#q', q); await pg.click('#bAsk'); await pg.wait_for_timeout(wait)
    return await ev(pg, STATE)

async def s_local(pg):
    s = await ev(pg, STATE)
    assert s['src'].startswith('本机 Claude') and '联网' in s['src'], s['src']
    assert s['web'] is True and s['chat'] is True and s['plus'] is False, s
    s = await ask(pg)
    assert 'sample' not in s['log'], s['log']
    assert '本机的回答' in s['md'], s['md']
    assert s['status'].startswith('已保存（本机 Claude，联网 2 次）'), s['status']
    assert 'WebSearch' in s['start']['prompt'] and s['start']['web'] is True and s['start']['tier'] == 'default' and s['start']['images'] == [], s['start']['tier']

async def s_down(pg):
    s = await ask(pg)
    assert s['log'].count('sample') == 1, s['log']
    assert '页面内的回答' in s['md']
    assert '本机服务没有运行' in s['status'], s['status']
    assert s['src'] == 'Claude（页面内），用 Parallel Search 联网', s['src']
    assert s['sampleTools'] is True and s['web'] is True, 'fallback keeps connector search, still no switch'
    s = await ask(pg, '第二个问题')
    assert s['log'].count('host:snapdag:start_answer') == 1, 'no second try after the server is down'

async def s_joberr(pg):
    s = await ask(pg)
    assert '页面内的回答' in s['md'], s['md']
    assert '本机 Claude 没答完（本机的 Claude Code 还没有登录）' in s['status'], s['status']
    assert s['src'].startswith('本机 Claude'), 'a job error does not turn local off'

async def s_stop(pg):
    await pg.fill('#q', '慢问题'); await pg.click('#bAsk'); await pg.wait_for_timeout(1500)
    await pg.click('#detail [data-a="aStop"], #detail #aStop, #detail button:has-text("停止")')
    await pg.wait_for_timeout(1500)
    s = await ev(pg, STATE)
    assert s['cancelled'] == 1, s
    assert 'sample' not in s['log'], 'no fallback after the user stops'
    assert '写到一半' in s['md'] and '已停止' in s['md'], s['md']

async def s_nohost(pg):
    s = await ev(pg, STATE)
    assert s['src'] == 'Claude（页面内），用 Parallel Search 联网' and s['web'] is True, s
    s = await ask(pg)
    assert s['log'][0] == 'sample' and not any('host' in x for x in s['log']) and s['sampleTools'] is True, s['log']

async def s_noconnector(pg):
    s = await ev(pg, STATE)
    assert s['src'] == 'Claude（页面内），没有连接搜索连接器，不能联网', s['src']

async def s_weboff(pg):
    await pg.click('#bCustom'); await pg.click('#segWeb [data-web="0"]'); await pg.wait_for_timeout(100)
    s = await ev(pg, STATE)
    assert s['src'] == '本机 Claude（你电脑上的 Claude Code），不联网', s['src']
    pressed = await ev(pg, "[...document.querySelectorAll('#segWeb button')].map(b => b.getAttribute('aria-pressed'))")
    assert pressed == ['false', 'true'], pressed
    await pg.keyboard.press('Escape'); await pg.click('#q')
    s = await ask(pg)
    assert s['start']['web'] is False and '关掉了联网' in s['start']['prompt'] and 'WebSearch' not in s['start']['prompt'], s['start']['prompt'][-80:]
    await pg.reload(); await pg.wait_for_timeout(700)
    s = await ev(pg, STATE)
    assert s['src'].endswith('不联网'), 'remembered across reloads'

async def s_weboff_page(pg):
    await pg.click('#bCustom'); await pg.click('#segWeb [data-web="0"]'); await pg.click('#q')
    s = await ask(pg)
    assert s['sampleTools'] is False and 'sample' in s['log'], s

async def s_plus(pg):
    s = await ev(pg, STATE)
    assert s['plus'] is False and s['menu'] is True
    assert (await pg.inner_text('#bImg')).strip() == '+'
    await pg.click('#bImg')
    assert (await ev(pg, STATE))['menu'] is False
    assert await ev(pg, "document.activeElement.id") == 'miImg', 'focus moves into the menu'
    await pg.keyboard.press('Escape')
    assert (await ev(pg, STATE))['menu'] is True
    await pg.click('#bImg'); await pg.mouse.click(5, 5); await pg.wait_for_timeout(100)
    assert (await ev(pg, STATE))['menu'] is True, 'outside click closes'
    await pg.click('#bImg')
    async with pg.expect_file_chooser() as fc:
        await pg.click('#miImg')
    chooser = await fc.value
    assert chooser.is_multiple(), 'picker allows several images'
    assert (await ev(pg, STATE))['menu'] is True, 'menu closes after choosing'

async def s_images(pg):
    import struct, zlib
    def png(w, h):
        raw = b''.join(b'\x00' + os.urandom(w * 3) for _ in range(h))
        chunk = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
        return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 0)) + chunk(b'IEND', b'')
    small, big = png(20, 20), png(600, 600)
    await pg.click('#bImg')
    async with pg.expect_file_chooser() as fc:
        await pg.click('#miImg')
    await (await fc.value).set_files(files=[{'name': 's.png', 'mimeType': 'image/png', 'buffer': small}])
    s = await ask(pg, '看图')
    assert len(s['start']['images']) == 1 and s['start']['images'][0]['media_type'] == 'image/png', s['start']
    assert '图片 1 张' in s['md'], s['md']
    await pg.set_input_files('#fImg', files=[{'name': 'b.png', 'mimeType': 'image/png', 'buffer': big}])
    s = await ask(pg, '看大图')
    assert s['log'].count('sample') == 1, s['log']
    assert '图片太大或格式不支持' in s['status'], s['status']

async def s_flaky(pg):
    s = await ask(pg, wait=6000)
    assert 'sample' not in s['log'] and '本机的回答' in s['md'], (s['log'], s['md'])

async def s_busy(pg):
    s = await ask(pg)
    assert s['log'].count('sample') == 1 and '最多 3 个' in s['status'], s['status']
    assert s['src'].startswith('本机 Claude'), 'busy is not down'

async def main():
    results = [
        await scenario('local-answers', {'host': True, 'parallel': True}, s_local),
        await scenario('server-down-falls-back', {'host': True, 'parallel': True, 'hostDown': True}, s_down),
        await scenario('job-error-falls-back', {'host': True, 'jobErr': '本机的 Claude Code 还没有登录'}, s_joberr),
        await scenario('stop-cancels-local-job', {'host': True, 'slow': True}, s_stop),
        await scenario('no-host-uses-page-claude', {'parallel': True}, s_nohost),
        await scenario('no-connector-shown', {}, s_noconnector),
        await scenario('web-off-local', {'host': True, 'parallel': True}, s_weboff),
        await scenario('web-off-page', {'parallel': True}, s_weboff_page),
        await scenario('plus-menu', {'host': True}, s_plus),
        await scenario('images', {'host': True}, s_images),
        await scenario('transient-bridge-error-retries', {'host': True, 'flaky': True}, s_flaky),
        await scenario('server-busy-falls-back', {'host': True, 'startErr': 'tool_error'}, s_busy),
    ]
    sys.exit(0 if all(results) else 1)

if __name__ == "__main__":
    asyncio.run(main())
