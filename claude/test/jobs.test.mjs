import test from 'node:test';
import assert from 'node:assert/strict';
import {Jobs} from '../server/jobs.mjs';

function fakeRun() {
  const runs = [];
  const run = (input, on) => { const r = {input, on, cancelled: 0, killed: 0}; runs.push(r); return {cancel() { r.cancelled++; on({type: 'cancelled'}); }, kill() { r.killed++; }}; };
  return {runs, run};
}

test('a job streams, counts tools and finishes', () => {
  const {runs, run} = fakeRun(); const jobs = new Jobs({run});
  const id = jobs.start({prompt: 'q'});
  runs[0].on({type: 'text', text: '标题：x\n正'});
  runs[0].on({type: 'tool', kind: 'search', detail: 'abc'});
  runs[0].on({type: 'tool', kind: 'fetch', detail: 'https://example.com/a'});
  let s = jobs.get(id);
  assert.equal(s.status, 'running'); assert.equal(s.text, '标题：x\n正'); assert.equal(s.searches, 1); assert.equal(s.fetches, 1);
  assert.equal(s.activity, '正在阅读：example.com/a');
  runs[0].on({type: 'done', text: '标题：x\n正文', costUsd: 0.1, searches: 0, fetches: 3});
  s = jobs.get(id);
  assert.equal(s.status, 'done'); assert.equal(s.text, '标题：x\n正文'); assert.equal(s.fetches, 3);
  runs[0].on({type: 'text', text: 'late'});
  assert.equal(jobs.get(id).text, '标题：x\n正文', 'events after the end are ignored');
  jobs.close();
});

test('at most `max` running jobs', () => {
  const {run} = fakeRun(); const jobs = new Jobs({run, max: 2});
  jobs.start({}); jobs.start({});
  assert.throws(() => jobs.start({}), /最多 2 个/);
  jobs.close();
});

test('cancel and unknown ids', () => {
  const {runs, run} = fakeRun(); const jobs = new Jobs({run});
  const id = jobs.start({});
  assert.equal(jobs.cancel(id), true); assert.equal(runs[0].cancelled, 1);
  assert.equal(jobs.get(id).status, 'cancelled');
  assert.equal(jobs.cancel(id), true); assert.equal(runs[0].cancelled, 1, 'second cancel is a no-op');
  assert.equal(jobs.get('nope'), null); assert.equal(jobs.cancel('nope'), false);
  jobs.close();
});

test('a job nobody polls is stopped; finished jobs are forgotten later', () => {
  let t = 0; const {runs, run} = fakeRun();
  const jobs = new Jobs({run, idleMs: 1000, keepMs: 5000, now: () => t});
  const a = jobs.start({}), b = jobs.start({});
  t = 900; jobs.get(b); t = 1500; jobs.sweep();
  assert.equal(jobs.get(a).status, 'error'); assert.equal(runs[0].killed, 1);
  assert.equal(jobs.get(b).status, 'running', 'polled job keeps running');
  t = 9000; jobs.sweep();
  assert.equal(jobs.get(a), null);
  jobs.close();
});

test('a runner that throws becomes an error job', () => {
  const jobs = new Jobs({run: () => { throw Error('spawn failed'); }});
  const id = jobs.start({});
  assert.equal(jobs.get(id).status, 'error'); assert.equal(jobs.get(id).error, 'spawn failed');
  assert.equal(jobs.running(), 0);
  jobs.close();
});

test('close stops everything still running', () => {
  const {runs, run} = fakeRun(); const jobs = new Jobs({run});
  const a = jobs.start({}); jobs.start({});
  runs[1].on({type: 'done', text: 'x'});
  jobs.close();
  assert.equal(runs[0].cancelled, 1); assert.equal(runs[1].cancelled, 0);
  assert.equal(jobs.get(a).status, 'cancelled');
});
