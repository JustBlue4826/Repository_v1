// rules.js — the slot for the future monitor. Empty on purpose.
//
// A rule looks at each new event (and everything saved so far) and either
// returns null or returns a message to show at the top of the screen.
// Example, left switched off:
//
//   (e, state) => e.type === 'camera.away' ? 'You left the desk.' : null,
//
// Add rules to this array. No AI, just code you can read.

export const rules = [];

export function runRules(e, state, list = rules) {
  for (const rule of list) {
    const msg = rule(e, state);
    if (msg) return msg;
  }
  return null;
}
