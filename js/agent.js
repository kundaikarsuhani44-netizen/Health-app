// Talks to the live AI if the host has a key, otherwise uses the demo rules.
import { runRules } from './rules.js';
import { guard } from './guard.js';

export let mode = 'demo';
export async function detect() {
  try {
    const r = await fetch('api/agent', { signal: AbortSignal.timeout(5000) });
    if (r.ok && (await r.json()).live) mode = 'live';
  } catch { /* static host or offline: stay in demo mode */ }
  return mode;
}
export async function think(input) {
  let note = '';
  if (mode === 'live') {
    try {
      const r = await fetch('api/agent', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input), signal: AbortSignal.timeout(45_000) });
      const j = await r.json();
      if (j.safety) return { safety: j.safety };
      if (r.ok && j.result) return { result: guardAgain(j.result, input.state), by: 'ai' };
    } catch { /* fall through */ }
    note = 'The AI could not be reached, so simple rules handled this one.';
  }
  if (input.image) return { error: note ? 'The AI could not be reached, so the photo was not read. Type what is in it, or try again.' : 'Reading photos needs the live AI. In demo mode, type what is on the plate.' };
  return { result: guard(runRules(input), input.state), by: 'rules', note };
}
// The server already applied the guard. Only check the plan still makes sense.
function guardAgain(r, state) {
  if (state.hold) r.decision = { action: 'none', next: state.current, why: '' };
  return r;
}
