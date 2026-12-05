// Answers run as jobs: the page starts one, then polls it, because a page's tool call
// resolves once and cannot stream. A job nobody polls for `idleMs` (the page was closed)
// is stopped so it does not keep spending the user's Claude usage.
import {randomUUID} from 'node:crypto';

export class Jobs {
  constructor({run, max = 3, keepMs = 20 * 60e3, idleMs = 5 * 60e3, tickMs = 15e3, now = () => Date.now()}) {
    Object.assign(this, {run, max, keepMs, idleMs, now}); this.jobs = new Map();
    this.timer = setInterval(() => this.sweep(), tickMs); this.timer.unref?.();
  }
  running() { let n = 0; for (const j of this.jobs.values()) if (j.status === 'running') n++; return n; }
  sweep() {
    const t = this.now();
    for (const [id, j] of this.jobs) {
      if (j.status === 'running' && t - j.seenAt > this.idleMs) { j.handle?.kill?.(); this.event(j, {type: 'error', message: '页面很久没有来取回答（可能已关闭），回答已停止'}); }
      else if (j.status !== 'running' && t - j.finishedAt > this.keepMs) this.jobs.delete(id);
    }
  }
  start(input) {
    this.sweep();
    if (this.running() >= this.max) throw Error(`本机同时最多 ${this.max} 个回答，等一个完成再问`);
    const id = 'j' + randomUUID().replace(/-/g, '').slice(0, 20), t = this.now();
    const job = {id, status: 'running', text: '', activity: '正在思考…', tools: [], searches: 0, fetches: 0, error: null, costUsd: null, startedAt: t, seenAt: t, finishedAt: null, handle: null};
    this.jobs.set(id, job);
    try { job.handle = this.run(input, ev => this.event(job, ev)); }
    catch (e) { this.event(job, {type: 'error', message: String(e && e.message || e)}); }
    return id;
  }
  event(job, ev) {
    if (job.status !== 'running') return;
    if (ev.type === 'text') { job.text = ev.text; job.activity = '正在写回答…'; }
    else if (ev.type === 'tool') {
      job.tools.push({kind: ev.kind, detail: ev.detail}); if (job.tools.length > 20) job.tools.shift();
      if (ev.kind === 'search') { job.searches++; job.activity = '正在搜索：' + String(ev.detail).slice(0, 60); }
      else { job.fetches++; job.activity = '正在阅读：' + String(ev.detail).replace(/^https?:\/\//, '').slice(0, 60); }
    } else if (ev.type === 'done') {
      Object.assign(job, {status: 'done', text: ev.text || job.text, activity: '', costUsd: ev.costUsd ?? null, finishedAt: this.now()});
      job.searches = Math.max(job.searches, ev.searches || 0); job.fetches = Math.max(job.fetches, ev.fetches || 0);
    } else if (ev.type === 'error') Object.assign(job, {status: 'error', error: ev.message || '未知错误', activity: '', finishedAt: this.now()});
    else if (ev.type === 'cancelled') Object.assign(job, {status: 'cancelled', activity: '', finishedAt: this.now()});
  }
  get(id) {
    const j = this.jobs.get(id); if (!j) return null;
    j.seenAt = this.now();
    return {jobId: j.id, status: j.status, text: j.text, activity: j.activity, searches: j.searches, fetches: j.fetches, recentTools: j.tools.slice(-5), error: j.error, costUsd: j.costUsd, elapsedMs: (j.finishedAt || this.now()) - j.startedAt};
  }
  cancel(id) { const j = this.jobs.get(id); if (!j) return false; if (j.status === 'running') j.handle?.cancel?.(); this.event(j, {type: 'cancelled'}); return true; }
  close() { clearInterval(this.timer); for (const j of this.jobs.values()) if (j.status === 'running') { j.handle?.cancel?.(); this.event(j, {type: 'cancelled'}); } }
}
