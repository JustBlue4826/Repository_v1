// gist.js — syncs between devices through one secret GitHub Gist.
// You paste a GitHub token once per device. Nothing else is needed.
// Any other backend just needs the same two functions: pull() and push(state).

const API = 'https://api.github.com/gists';
const FILE = 'monitor-state.json';

export function gistSync({ token, gistId, onGistId }) {
  const headers = { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' };
  return {
    async pull() {
      if (!gistId) return null;
      const r = await fetch(`${API}/${gistId}`, { headers });
      if (!r.ok) throw new Error('pull failed: ' + r.status);
      const g = await r.json();
      const f = g.files[FILE];
      return f ? JSON.parse(f.content) : null;
    },
    async push(state) {
      const body = JSON.stringify({
        description: 'monitor app data',
        public: false,
        files: { [FILE]: { content: JSON.stringify(state) } },
      });
      const r = await fetch(gistId ? `${API}/${gistId}` : API, {
        method: gistId ? 'PATCH' : 'POST', headers, body,
      });
      if (!r.ok) throw new Error('push failed: ' + r.status);
      if (!gistId) { gistId = (await r.json()).id; onGistId && onGistId(gistId); }
    },
  };
}
