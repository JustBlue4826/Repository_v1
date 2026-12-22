// store.js — all saved data. Lives in localStorage, one JSON blob.
// Shape: { events: [...], lists: { should: [], shouldnt: [], updatedAt } }

const KEY = 'monitor.state.v1';
const MAX_EVENTS = 5000; // oldest are dropped past this

export function emptyState() {
  return { events: [], lists: { should: [], shouldnt: [], updatedAt: 0 } };
}

// Merge two states (local + synced copy). Pure, so it's testable.
// Events: union by id, sorted by time. Lists: newest edit wins.
export function mergeState(a, b) {
  const byId = new Map();
  for (const e of [...a.events, ...b.events]) byId.set(e.id, e);
  const events = [...byId.values()].sort((x, y) => x.t - y.t).slice(-MAX_EVENTS);
  const lists = (b.lists.updatedAt > a.lists.updatedAt) ? b.lists : a.lists;
  return { events, lists };
}

export function createStore(storage = globalThis.localStorage) {
  let state = emptyState();
  try { state = { ...state, ...JSON.parse(storage.getItem(KEY)) }; } catch {}
  const subs = new Set();
  const save = () => {
    storage.setItem(KEY, JSON.stringify(state));
    subs.forEach((fn) => fn(state));
  };
  return {
    get: () => state,
    onChange(fn) { subs.add(fn); return () => subs.delete(fn); },
    addEvent(e) { state.events.push(e); state.events = state.events.slice(-MAX_EVENTS); save(); },
    setLists(should, shouldnt) {
      state.lists = { should, shouldnt, updatedAt: Date.now() };
      save();
    },
    merge(other) { state = mergeState(state, other); save(); },
    clear() { state = emptyState(); save(); },
  };
}

export function deviceId(storage = globalThis.localStorage) {
  let id = storage.getItem('monitor.device');
  if (!id) {
    const ua = (globalThis.navigator?.userAgent || '');
    const kind = /Android|iPhone|iPad/.test(ua) ? 'phone' : 'pc';
    id = kind + '-' + Math.random().toString(36).slice(2, 6);
    storage.setItem('monitor.device', id);
  }
  return id;
}
