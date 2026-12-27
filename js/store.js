// Everything stays in this browser. There is no account and no database.
const KEY = 'thoda-v1';
const blank = () => ({ v: 1, offset: 0, profile: null, current: null, startedOn: '', days: {}, log: [], tried: [], doctor: [], labs: [], hold: null, last: null, opened: '' });
export let db = blank();
export function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s?.v === 1) db = { ...blank(), ...s }; } catch { /* private mode: keep in memory */ } }
export function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* same */ } }
export function wipe() { db = blank(); try { localStorage.removeItem(KEY); } catch { /* same */ } }
export function replace(next) { db = { ...blank(), ...next }; save(); }

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addDays = (s, n) => { const [y, m, d] = s.split('-').map(Number); return iso(new Date(y, m - 1, d + n)); };
export const today = () => addDays(iso(new Date()), db.offset);
export const between = (a, b) => { const f = (s) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); }; return Math.round((f(b) - f(a)) / 864e5); };
export const nice = (s, opt = { day: 'numeric', month: 'short' }) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-IN', opt); };
