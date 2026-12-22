// Run: node --test test/
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBus, startSensor } from '../src/core.js';
import { createStore, mergeState, emptyState } from '../src/store.js';
import { idleState } from '../src/sensors/activity.js';
import { toGray, frameDiff, classify } from '../src/sensors/camera.js';
import { runRules } from '../src/rules.js';

const memStorage = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };

test('bus emits events with id, time, device', () => {
  const bus = createBus('pc-test');
  const got = [];
  bus.on((e) => got.push(e));
  bus.emit('x.y', { a: 1 });
  assert.equal(got[0].type, 'x.y');
  assert.equal(got[0].device, 'pc-test');
  assert.ok(got[0].id && got[0].t);
});

test('sensor start/stop works, sync or async', async () => {
  const bus = createBus('d'); const got = []; bus.on((e) => got.push(e.type));
  let stopped = false;
  const stop = startSensor(bus, { start: async (emit) => { emit('s.on'); return () => { stopped = true; }; } });
  await new Promise((r) => setTimeout(r, 0));
  await stop();
  assert.deepEqual(got, ['s.on']); assert.ok(stopped);
});

test('store saves and reloads', () => {
  const s = memStorage();
  const a = createStore(s);
  a.addEvent({ id: '1', t: 1, type: 'x' });
  a.setLists(['study'], ['games']);
  const b = createStore(s);
  assert.equal(b.get().events.length, 1);
  assert.deepEqual(b.get().lists.shouldnt, ['games']);
});

test('merge: union of events, newest lists win', () => {
  const a = { events: [{ id: 'a', t: 2 }, { id: 'b', t: 3 }], lists: { should: ['old'], shouldnt: [], updatedAt: 10 } };
  const b = { events: [{ id: 'b', t: 3 }, { id: 'c', t: 1 }], lists: { should: ['new'], shouldnt: [], updatedAt: 20 } };
  const m = mergeState(a, b);
  assert.deepEqual(m.events.map((e) => e.id), ['c', 'a', 'b']);
  assert.deepEqual(m.lists.should, ['new']);
  assert.deepEqual(mergeState(emptyState(), emptyState()).events, []);
});

test('idle after the timeout', () => {
  assert.equal(idleState(0, 59_999, 60_000), 'active');
  assert.equal(idleState(0, 60_000, 60_000), 'idle');
});

test('camera math: gray, diff, classify', () => {
  const white = new Uint8ClampedArray(4 * 4).fill(255);
  assert.deepEqual([...toGray(white, 4)], [255, 255, 255, 255]);
  assert.equal(frameDiff(Uint8Array.of(0, 10), Uint8Array.of(10, 0)), 10);
  assert.deepEqual(classify({ motion: 1, bgDiff: null }), { moving: false, present: null });
  assert.deepEqual(classify({ motion: 9, bgDiff: 30 }), { moving: true, present: true });
  assert.deepEqual(classify({ motion: 0, bgDiff: 2 }), { moving: false, present: false });
});

test('rules: first non-null message wins', () => {
  const rules = [() => null, (e) => (e.type === 'camera.away' ? 'left' : null)];
  assert.equal(runRules({ type: 'camera.away' }, {}, rules), 'left');
  assert.equal(runRules({ type: 'x' }, {}, rules), null);
});

test('gist sync: first push creates gist, second device pulls it', async () => {
  const { gistSync } = await import('../src/sync/gist.js');
  const gists = new Map();
  globalThis.fetch = async (url, opts = {}) => {
    const id = url.split('/gists')[1].replace('/', '');
    if (opts.method === 'POST') { gists.set('g1', JSON.parse(opts.body)); return { ok: true, json: async () => ({ id: 'g1' }) }; }
    if (opts.method === 'PATCH') { gists.set(id, JSON.parse(opts.body)); return { ok: true, json: async () => ({}) }; }
    return { ok: true, json: async () => gists.get(id) };
  };
  let saved;
  const pc = gistSync({ token: 't', onGistId: (id) => { saved = id; } });
  await pc.push({ events: [{ id: 'e1', t: 1 }], lists: { should: [], shouldnt: [], updatedAt: 0 } });
  assert.equal(saved, 'g1');
  const phone = gistSync({ token: 't', gistId: saved });
  const remote = await phone.pull();
  assert.equal(remote.events[0].id, 'e1');
});
