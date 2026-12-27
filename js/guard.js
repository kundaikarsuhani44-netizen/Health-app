// Limits on the agent. Whatever the AI returns passes through here before it
// can touch the plan or the screen. The demo rules pass through the same gate.
import { CHANGES, IDS } from './changes.js';

export const ACTIONS = ['start', 'keep', 'smaller', 'grow', 'swap', 'pause', 'none'];
const KINDS = ['setup', 'day_update', 'question', 'medicine', 'lab_report', 'unclear', 'new_day'];
const OUTCOMES = ['yes', 'partly', 'no', 'unknown'];

// Words the agent must never say: calorie talk, diagnosis, medicine or doses.
const BANNED = /\b(k?cal(orie)?s?|bmi|\d+\s*(mg|ml|units?)\b|metformin|insulin|glimepiride|you (have|are) (pre-?)?diabet\w*|you('re| are) cured|diagnos\w*|stop (taking )?(your )?(medicine|tablet)s?|cheat(ed)?|lazy|failed)\b/i;

const str = (v, max) => (typeof v === 'string' ? v.replace(/[<>]/g, '').trim().slice(0, max) : '');
const words = (s, n) => { const w = s.split(/\s+/); return w.length <= n ? s : w.slice(0, n).join(' ') + '…'; };
const clean = (v, max, n) => { const s = words(str(v, max), n); return BANNED.test(s) ? null : s; };

export function guard(raw, state) {
  const blocked = [];
  const r = raw && typeof raw === 'object' ? raw : {};
  const cur = state.current;
  const recent = state.recent || [];
  const out = {
    kind: KINDS.includes(r.kind) ? r.kind : 'unclear',
    did_change: OUTCOMES.includes(r.did_change) ? r.did_change : 'unknown',
    barrier: clean(r.barrier, 80, 10) || '',
    heard: (Array.isArray(r.heard) ? r.heard : []).slice(0, 8)
      .map((h) => ({ when: str(h?.when, 20), what: str(h?.what, 80) })).filter((h) => h.what),
    doctor_question: str(r.doctor_question, 160),
    // Lab values are stored as written. They are never explained.
    lab_values: (Array.isArray(r.lab_values) ? r.lab_values : []).slice(0, 12)
      .map((l) => ({ name: str(l?.name, 40), value: str(String(l?.value ?? ''), 20) })).filter((l) => l.name && l.value),
    red_flag: r.red_flag === true,
  };

  let reply = clean(r.reply, 400, 45);
  if (reply === null) { blocked.push('reply used words the agent may not say'); reply = ''; }
  let ask = clean(r.ask, 160, 22) || '';

  // The plan move
  const d = r.decision || {};
  let action = ACTIONS.includes(d.action) ? d.action : 'none';
  let why = clean(d.why, 200, 25);
  if (why === null) { blocked.push('reason used words the agent may not say'); why = ''; }
  let next = cur ? { ...cur } : null;

  if (state.hold || out.red_flag) { if (!['none', 'keep'].includes(action)) blocked.push('plan is on hold'); action = 'none'; }
  else if (['medicine', 'lab_report', 'question', 'unclear'].includes(out.kind) && action !== 'pause') action = 'none';

  if (action === 'start') {
    if (cur) action = 'keep';
    else if (IDS.includes(d.change_id)) next = { id: d.change_id, size: 1 };
    else { blocked.push('change not on the approved list'); action = 'none'; }
  } else if (!cur) {
    action = 'none';
  } else if (action === 'smaller') {
    if (cur.size > 0) next.size = cur.size - 1; else action = 'keep';
  } else if (action === 'grow') {
    const yes = recent.slice(-5).filter((x) => x === 'yes').length;
    if (cur.size < 2 && yes >= 3) next.size = cur.size + 1;
    else { blocked.push('too early to grow the change'); action = 'keep'; }
  } else if (action === 'swap') {
    if (IDS.includes(d.change_id) && d.change_id !== cur.id) next = { id: d.change_id, size: 0 };
    else { blocked.push('change not on the approved list'); action = 'keep'; }
  }
  if (next && !CHANGES[next.id]) next = cur;
  if (blocked.length && action === 'keep') { why = ''; reply = ''; }

  out.decision = { action, next, why };
  out.reply = reply;
  out.ask = ask;
  out.blocked = blocked;

  const p = r.profile;
  if (out.kind === 'setup' && p && typeof p === 'object') {
    out.profile = {
      name: str(p.name, 30),
      doctor_said: str(p.doctor_said, 90),
      retest_date: /^\d{4}-\d{2}-\d{2}$/.test(p.retest_date) ? p.retest_date : '',
      usual_food: str(p.usual_food, 200),
      limits: str(p.limits, 140),
    };
  }
  return out;
}
