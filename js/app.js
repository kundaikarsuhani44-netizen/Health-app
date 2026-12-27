import { changeText, CHANGES } from './changes.js';
import { checkSafety, checkHold, cardFor, HOLD_TEXT, HOLD_CAN_CLEAR } from './safety.js';
import { db, load, save, wipe, replace, today, addDays, between, nice } from './store.js';
import { detect, think, mode } from './agent.js';
import { thali, bowl } from './thali.js';
import { SETUP_SAMPLES, DAY_SAMPLES, sampleWeek } from './sample.js';

const $ = (s) => document.querySelector(s);
const main = $('#main');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lower = (s) => s[0].toLowerCase() + s.slice(1);
const framed = window.self !== window.top;
const Speech = framed ? null : (window.SpeechRecognition || window.webkitSpeechRecognition);

let tab = 'today', draft = null, busy = false, photo = null, problem = '', text = '';

/* ---------- agent state ---------- */
function agentState() {
  const t = today(), since = db.current?.since || t;
  const recent = Object.keys(db.days).filter((d) => d >= since && d < t).sort().map((d) => db.days[d].outcome).filter((o) => o !== 'paused' && o !== 'unknown');
  const base = db.days[t]?.base || db.current;
  const seen = Object.keys(db.days).filter((d) => d < t).sort().pop() || (db.startedOn ? addDays(db.startedOn, -1) : t);
  return {
    today: t, profile: db.profile, hold: db.hold, tried: db.tried, recent,
    current: base ? { id: base.id, size: base.size } : null,
    silent_days: db.current ? Math.max(0, Math.min(between(seen, t), between(since, t) + 1) - 1) : 0,
    lately: Object.keys(db.days).sort().slice(-5).map((d) => ({ date: d, outcome: db.days[d].outcome, heard: db.days[d].heard })),
  };
}
const MOVE = {
  start: (c) => `Started with: ${lower(changeText(c))}`,
  smaller: (c) => `Made it easier: ${lower(changeText(c))}`,
  grow: (c) => `One step further: ${lower(changeText(c))}`,
  swap: (c) => `Changed it to: ${lower(changeText(c))}`,
  pause: () => 'Did not count the day',
};
function addDoctor(q, urgent) {
  if (q && !db.doctor.some((x) => x.q === q)) db.doctor.unshift({ q, date: today(), urgent: !!urgent });
}
function applyMove(decision, from, since) {
  const { action, next, why } = decision;
  // A second message on the same day replaces that day's decision, never stacks on it.
  db.log = db.log.filter((l) => !(l.date === today() && l.trigger === 'message'));
  if (!MOVE[action]) return null;
  const prev = db.current ? { ...db.current } : null;
  if (action !== 'pause') {
    if (action === 'swap' && from) db.tried = [...new Set([...db.tried, from.id])];
    db.current = { ...next, since };
  }
  const entry = { date: today(), action, text: MOVE[action](next || from), why, prev };
  db.log.unshift(entry);
  return entry;
}

/* ---------- talking to the agent ---------- */
function showAlert(s, message) {
  const c = cardFor(s), el = $('#alert');
  if (s.level === 'soon') addDoctor(message, true);
  if (s.level === 'eating') db.hold = 'eating';
  save();
  el.innerHTML = `<h1 id="alert-t">${esc(c.title)}</h1><p>${esc(c.body)}</p>
    <div class="row">${c.call.map((n) => `<a href="tel:${n}">Call ${n}</a>`).join('')}</div>
    <div><button class="plain" id="alert-x">Close this message</button></div>`;
  el.hidden = false; el.querySelector('a').focus();
  $('#alert-x').onclick = () => { el.hidden = true; render(); };
}
function precheck(message) {
  const s = checkSafety(message);
  if (s) { text = ''; showAlert(s, message); return false; }
  const h = checkHold(message);
  if (h && !db.hold && !(db.cleared || []).includes(h)) { db.hold = h; save(); }
  return true;
}

async function sendSetup(message) {
  if (!message.trim() || busy || !precheck(message)) return;
  text = message; busy = true; problem = ''; render();
  const a = await think({ trigger: 'setup', message, state: agentState() });
  busy = false;
  if (a.safety) return showAlert(a.safety, message);
  const r = a.result;
  if (r?.red_flag) return showAlert({ id: 'ai', level: 'soon' }, message);
  if (!r || (r.decision.action !== 'start' && !db.hold)) { problem = a.error || r?.ask || 'Tell me a little about what you eat on a normal day.'; return render(); }
  draft = { ...r, note: a.note, message }; text = '';
  render(); window.scrollTo(0, 0);
}
async function sendDay(message) {
  if ((!message.trim() && !photo) || busy || !precheck(message)) return;
  text = message; busy = true; problem = ''; render();
  const state = agentState(), t = today(), img = photo;
  const a = await think({ trigger: 'message', message, state, ...(img ? { image: img } : {}) });
  busy = false;
  if (a.safety) return showAlert(a.safety, message);
  if (a.error) { problem = a.error; return render(); }
  const r = a.result;
  if (r.red_flag) return showAlert({ id: 'ai', level: 'soon' }, message || 'Something in my message needs a doctor');
  if (r.doctor_question) addDoctor(r.doctor_question);
  for (const l of r.lab_values) db.labs.unshift({ ...l, date: t });
  let entry = null;
  if (r.kind === 'day_update' && state.current && !db.hold) {
    const day = db.days[t] || { outcome: 'unknown', heard: [], base: state.current };
    day.heard = [...day.heard, ...r.heard].slice(-12);
    const counts = r.decision.action === 'pause' || r.did_change !== 'unknown' || !['keep', 'none'].includes(r.decision.action);
    if (r.decision.action === 'pause') day.outcome = 'paused';
    else if (r.did_change !== 'unknown') day.outcome = r.did_change;
    db.days[t] = day;
    if (counts) {
      db.current = { ...day.base, since: day.baseSince || db.current.since };
      day.baseSince = db.current.since;
      entry = applyMove(r.decision, state.current, addDays(t, 1));
      if (entry) entry.trigger = 'message';
    }
  } else if (db.hold && r.heard.length) {
    const day = db.days[t] || { outcome: 'unknown', heard: [], base: state.current };
    day.heard = [...day.heard, ...r.heard].slice(-12); db.days[t] = day;
  }
  db.last = { date: t, message: message || 'Photo', heard: r.heard, reply: r.reply, ask: r.ask, labs: r.lab_values, toDoctor: !!r.doctor_question, note: a.note || '', move: entry ? { text: entry.text, why: entry.why } : null };
  text = ''; photo = null; save(); render();
  $('.answer')?.scrollIntoView({ block: 'nearest' });
}
// Once per new day the agent looks at the plan without being asked.
async function newDay() {
  const t = today();
  if (!db.current || db.opened === t) return;
  const first = db.opened; db.opened = t; db.last = null; save();
  if (db.hold || !first) return;
  const state = agentState();
  const a = await think({ trigger: 'new_day', state });
  const r = a.result;
  if (!r || t !== today() || db.days[t]) return;
  if (['smaller', 'swap', 'pause'].includes(r.decision.action) && r.decision.action !== 'pause') {
    const e = applyMove(r.decision, state.current, t);
    if (e) db.last = { date: t, own: true, heard: [], reply: r.reply, ask: '', labs: [], move: { text: e.text, why: e.why } };
  }
  save(); render();
}
function undo() {
  const e = db.log[0]; if (!e?.prev) return;
  db.current = e.prev; db.log.shift();
  if (e.action === 'pause' && db.days[today()]) db.days[today()].outcome = 'unknown';
  db.last = { ...db.last, reply: 'Put back the way it was.', ask: '', move: null, own: false }; save(); render();
}

/* ---------- screens ---------- */
const tools = (label) => `<div class="row">
  <button class="primary" data-send ${busy ? 'disabled' : ''}>${busy ? 'Reading…' : label}</button>
  ${Speech ? '<button class="plain" data-mic>Speak</button>' : ''}
  ${mode === 'live' && db.current ? '<label class="plain photo" style="border-radius:10px;min-height:44px;padding:8px 18px;font-weight:700;cursor:pointer">Add photo<input type="file" accept="image/*" data-photo hidden></label>' : ''}</div>`;

function startScreen() {
  return `<section class="hero"><div class="wrap">${thali(null)}<div class="txt">
    <h1>One small change until your next sugar test</h1>
    <p>Tell me what the doctor said and what you eat on a normal day. Any language, any spelling.</p>
    <textarea id="box" aria-label="About you and your normal day" placeholder="Doctor said my sugar is borderline. Morning I have…">${esc(text)}</textarea>
    ${problem ? `<p role="status"><strong>${esc(problem)}</strong></p>` : ''}
    ${tools('Find my one change')}
    <div class="samples"><p class="note">Or try a made-up person</p>${SETUP_SAMPLES.map((s, i) => `<button data-sample="${i}">${esc(s.slice(0, 74))}…</button>`).join('')}</div>
  </div></div></section>`;
}
function confirmScreen() {
  const p = draft.profile || {};
  if (db.hold) return holdBlock();
  return `<section class="hero"><div class="wrap">${thali(draft.decision.next)}<div class="txt">
    <p class="when">Your one change</p><h1>${esc(changeText(draft.decision.next))}</h1>
    <p>${esc(draft.decision.why)} ${esc(draft.reply)}</p></div></div></section>
  <form class="wrap form" id="confirm"><h2>Did I understand you?</h2>
    <label>What the doctor said<input id="f-said" value="${esc(p.doctor_said)}" placeholder="Not mentioned"></label>
    <label>Next test date<input id="f-date" type="date" value="${esc(p.retest_date)}"></label>
    <label>Your normal food<input id="f-food" value="${esc(p.usual_food)}"></label>
    <label>What I must respect<input id="f-lim" value="${esc(p.limits)}" placeholder="Nothing mentioned"></label>
    ${draft.note ? `<p class="note">${esc(draft.note)}</p>` : ''}
    <div class="row"><button class="primary">Yes, start</button><button type="button" class="plain" data-back>Say it again</button></div>
  </form>`;
}
const EATING = 'Your food plan is paused. Please talk to a doctor or someone you trust. You can still keep notes and questions here.';
function holdBlock() {
  return `<section class="hero"><div class="wrap">${thali(null)}<div class="txt"><h1>Your doctor comes first</h1>
    <p>${esc(HOLD_TEXT[db.hold] || EATING)}</p>
    <div class="row">${HOLD_CAN_CLEAR.includes(db.hold) ? '<button class="primary" data-clear>My doctor said food changes are fine</button>' : ''}
    ${db.current || db.profile ? '' : '<button class="plain" data-notes>Keep notes for my doctor</button>'}</div></div></div></section>`;
}
function answerBlock() {
  const l = db.last; if (!l || l.date !== today()) return '';
  return `<section class="answer" aria-live="polite"><div class="wrap">
    ${l.own ? '<h2>I changed your plan while you were away</h2>' : ''}
    ${l.reply ? `<p class="reply">${esc(l.reply)}</p>` : ''}${l.ask ? `<p class="reply">${esc(l.ask)}</p>` : ''}
    ${l.heard.length ? `<div><p class="note">What I understood</p><ul class="heard">${l.heard.map((h) => `<li><b>${esc(h.when)}</b> ${esc(h.what)}</li>`).join('')}</ul></div>` : ''}
    ${l.labs.length ? `<ul class="heard">${l.labs.map((x) => `<li><b>${esc(x.name)}</b> ${esc(x.value)}</li>`).join('')}</ul>` : ''}
    ${l.move ? `<div class="moved"><p><strong>${esc(l.move.text)}.</strong> ${esc(l.move.why)}</p><button class="textbtn" data-undo>Undo</button></div>` : ''}
    ${l.toDoctor ? '<p><button class="textbtn" data-go="doctor">See your doctor list</button></p>' : ''}
    ${l.note ? `<p class="note">${esc(l.note)}</p>` : ''}</div></section>`;
}
function todayScreen() {
  const t = today(), done = ['yes', 'partly', 'no', 'paused'].includes(db.days[t]?.outcome);
  const left = db.profile?.retest_date ? between(t, db.profile.retest_date) : null;
  const hero = db.hold ? holdBlock() : `<section class="hero"><div class="wrap">${thali(db.current)}<div class="txt">
    <p class="when">${done ? 'For tomorrow' : `For today, ${nice(t, { weekday: 'long', day: 'numeric', month: 'long' })}`}</p>
    <h1>${esc(changeText(db.current))}</h1>
    <p>Everything else stays as it is.${left > 0 ? ` ${left} days to your test.` : left !== null ? ' Your test date has come. Take the Doctor page with you.' : ''}</p></div></div></section>`;
  return `${hero}${answerBlock()}<section class="wrap say">
    <h2>${done ? 'Anything else today?' : db.hold ? 'Keep a note' : 'How did today go?'}</h2>
    ${done || db.hold ? '' : '<div class="row"><button class="plain" data-quick="Did it">Did it</button><button class="plain" data-quick="Partly">Partly</button><button class="plain" data-quick="Not today">Not today</button></div>'}
    <textarea id="box" aria-label="Tell me about your day" placeholder="Or say what you ate, in your own words">${esc(text)}</textarea>
    ${photo ? `<div class="photo"><img alt="Your photo" src="data:${photo.mime};base64,${photo.data}"><button class="textbtn" data-nophoto>Remove photo</button></div>` : ''}
    ${problem ? `<p role="status"><strong>${esc(problem)}</strong></p>` : ''}
    ${tools('Send')}
    <p class="note">Try: ${DAY_SAMPLES.map((s, i) => `<button class="textbtn" data-day="${i}">${esc(s)}</button>`).join(' ')}</p></section>`;
}
const WORD = { yes: 'Did it', partly: 'Partly', no: 'Not that day', paused: 'Special day', unknown: 'Noted' };
function daysScreen() {
  const t = today(), n = Math.max(6, Math.min(27, between(db.startedOn || t, t)));
  const list = Array.from({ length: n + 1 }, (_, i) => addDays(t, i - n));
  const good = Object.values(db.days).filter((d) => d.outcome === 'yes' || d.outcome === 'partly').length;
  const ate = Object.keys(db.days).filter((d) => db.days[d].heard.length).sort().reverse().slice(0, 10);
  return `<div class="wrap page"><div><h1>My days</h1><p>${good ? `${good} ${good === 1 ? 'day' : 'days'} with a small change. Empty bowls are fine, nothing to catch up.` : 'Each day you write to me fills a bowl here.'}</p></div>
    <ul class="bowls">${list.map((d) => { const o = db.days[d]?.outcome; return `<li title="${esc(WORD[o] || 'No message')}">${bowl(o)}${nice(d)}<br>${WORD[o] || '&nbsp;'}</li>`; }).join('')}</ul>
    <section><h2>What Thoda decided</h2><ul class="log">${db.log.map((l) => `<li><time>${nice(l.date)}</time><div><strong>${esc(l.text)}.</strong> ${esc(l.why)}</div></li>`).join('') || '<li><span></span>Nothing yet.</li>'}</ul></section>
    ${ate.length ? `<section><h2>What you told me</h2><ul class="log">${ate.map((d) => `<li><time>${nice(d)}</time><div>${db.days[d].heard.map((h) => `<b>${esc(h.when)}</b> ${esc(h.what)}`).join('; ')}</div></li>`).join('')}</ul></section>` : ''}</div>`;
}
function summary() {
  const v = Object.values(db.days), c = (o) => v.filter((d) => d.outcome === o).length;
  const kept = [...new Set(v.map((d) => d.base?.id).filter(Boolean))].map((id) => CHANGES[id].about);
  return { c, kept, total: v.length };
}
function doctorScreen() {
  const s = summary(), p = db.profile || {};
  return `<div class="wrap page"><div><h1>For your doctor</h1><p>${p.retest_date ? `Test on ${nice(p.retest_date, { day: 'numeric', month: 'long', year: 'numeric' })}.` : 'No test date yet.'} Written by the patient with an app, not a medical record.</p></div>
  <div class="two"><section><h2>What I want to ask</h2><ul class="qs">${db.doctor.map((q, i) => `<li><span class="${q.urgent ? 'urgent' : ''}">${esc(q.q)}</span><button class="textbtn noprint" data-del="${i}" aria-label="Remove ${esc(q.q)}">Remove</button></li>`).join('') || '<li>Questions about medicine or test results are kept here.</li>'}</ul>
    <form id="addq" class="row noprint" style="margin-top:12px"><input id="q" aria-label="New question" placeholder="Write a question" style="flex:1 1 200px"><button class="plain">Add</button></form></section>
  <section><h2>What I really did</h2>${s.total ? `<p>I worked on ${esc(s.kept.join('; ') || 'keeping notes')}.</p><p>Out of ${s.total} days I wrote about: ${s.c('yes')} done, ${s.c('partly')} partly, ${s.c('no')} not done, ${s.c('paused')} special days.</p>` : '<p>Nothing noted yet.</p>'}
    ${p.usual_food ? `<h3 style="margin-top:16px">My normal food</h3><p>${esc(p.usual_food)}</p>` : ''}
    ${db.labs.length ? `<h3 style="margin-top:16px">Results I typed in, not explained here</h3><ul class="qs">${db.labs.map((l) => `<li><span>${esc(l.name)}</span><b>${esc(l.value)}</b></li>`).join('')}</ul>` : ''}</section></div>
  <div class="row noprint"><button class="primary" data-copy>Copy this page</button>${framed ? '' : '<button class="plain" data-print>Print</button>'}<span id="copied" role="status"></span></div></div>`;
}

function render() {
  const box = $('#box'); if (box && document.activeElement === box && !busy) text = text || '';
  const on = !!db.profile && !draft;
  $('#nav').hidden = !on;
  document.querySelectorAll('#nav button').forEach((b) => (b.dataset.tab === tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
  main.innerHTML = !on ? (draft ? confirmScreen() : startScreen()) : { today: todayScreen, days: daysScreen, doctor: doctorScreen }[tab]();
  $('#t-next').hidden = !db.current;
  $('#mode').textContent = mode === 'live'
    ? 'Live AI is on. What you write is sent to Google Gemini to be read. Your notes are kept only in this browser.'
    : 'Demo mode: simple built-in rules are answering, not AI. Your notes stay in this browser.';
}
function begin(profile, current) {
  const t = today();
  db.profile = profile; db.startedOn = db.startedOn || t; db.opened = t;
  if (current) { applyMove({ action: 'start', next: current, why: draft?.decision.why || '' }, null, t); }
  if (draft?.lab_values?.length) db.labs = draft.lab_values.map((l) => ({ ...l, date: t }));
  draft = null; tab = 'today'; save(); render(); window.scrollTo(0, 0);
}

/* ---------- events ---------- */
main.addEventListener('input', (e) => { if (e.target.id === 'box') text = e.target.value; });
main.addEventListener('submit', (e) => {
  e.preventDefault();
  if (e.target.id === 'confirm') begin({ ...draft.profile, doctor_said: $('#f-said').value, retest_date: $('#f-date').value, usual_food: $('#f-food').value, limits: $('#f-lim').value }, draft.decision.next);
  if (e.target.id === 'addq') { addDoctor($('#q').value.trim()); save(); render(); $('#q').focus(); }
});
main.addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset, send = (m) => (db.profile ? sendDay(m) : sendSetup(m));
  if ('send' in d) send($('#box').value);
  else if (d.sample) { text = SETUP_SAMPLES[d.sample]; sendSetup(text); }
  else if (d.day) { text = DAY_SAMPLES[d.day]; render(); $('#box').focus(); }
  else if (d.quick) sendDay(d.quick);
  else if ('undo' in d) undo();
  else if ('back' in d) { text = draft.message; draft = null; render(); }
  else if ('nophoto' in d) { photo = null; render(); }
  else if (d.go) { tab = d.go; render(); window.scrollTo(0, 0); }
  else if (d.del) { db.doctor.splice(d.del, 1); save(); render(); }
  else if ('notes' in d) begin(draft?.profile || {}, null);
  else if ('clear' in d) {
    db.cleared = [...(db.cleared || []), db.hold]; db.hold = null; save();
    if (!db.current) { const m = draft?.message || db.profile?.usual_food || ''; draft = null; db.profile = null; if (m) return sendSetup(m); }
    render();
  } else if ('print' in d) window.print();
  else if ('copy' in d) {
    const s = summary(), p = db.profile || {};
    const out = ['For my doctor (written by the patient with an app, not a medical record)', p.retest_date && `Test date: ${p.retest_date}`, `Days noted: ${s.total}. Done ${s.c('yes')}, partly ${s.c('partly')}, not done ${s.c('no')}, special days ${s.c('paused')}.`, s.kept.length && `Worked on: ${s.kept.join('; ')}`, p.usual_food && `Normal food: ${p.usual_food}`, db.labs.length && `Results typed in: ${db.labs.map((l) => `${l.name} ${l.value}`).join(', ')}`, 'Questions:', ...db.doctor.map((q) => `- ${q.q}`)].filter(Boolean).join('\n');
    try { await navigator.clipboard.writeText(out); $('#copied').textContent = 'Copied'; } catch { $('#copied').textContent = 'Could not copy. Select the text instead.'; }
  } else if ('mic' in d) listen(b);
});
main.addEventListener('change', async (e) => {
  if (!('photo' in e.target.dataset) || !e.target.files[0]) return;
  try {
    const bmp = await createImageBitmap(e.target.files[0]), k = Math.min(1, 1024 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = bmp.width * k; c.height = bmp.height * k;
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    photo = { mime: 'image/jpeg', data: c.toDataURL('image/jpeg', 0.8).split(',')[1] }; problem = '';
  } catch { problem = 'That photo could not be opened. Try a JPG or PNG.'; }
  render();
});
let rec = null;
function listen(b) {
  if (rec) return rec.stop();
  rec = new Speech(); rec.lang = 'hi-IN'; rec.interimResults = false;
  const before = $('#box').value;
  b.textContent = 'Listening, tap to stop'; b.classList.add('listening');
  rec.onresult = (e) => { text = `${before} ${[...e.results].map((r) => r[0].transcript).join(' ')}`.trim(); };
  rec.onerror = (e) => { problem = e.error === 'not-allowed' ? 'The microphone is blocked. Allow it in the browser, or type.' : 'I did not catch that. Try again, or type.'; };
  rec.onend = () => { rec = null; render(); };
  problem = ''; rec.start();
}
$('#nav').addEventListener('click', (e) => { const t = e.target.dataset.tab; if (t) { tab = t; problem = ''; render(); window.scrollTo(0, 0); } });
$('#t-next').onclick = async () => { db.offset += 1; tab = 'today'; draft = null; problem = ''; save(); render(); window.scrollTo(0, 0); await newDay(); };
$('#t-week').onclick = async () => { replace(sampleWeek(addDays(today(), -db.offset))); draft = null; tab = 'today'; problem = ''; render(); window.scrollTo(0, 0); await newDay(); };
let sure = 0;
$('#t-wipe').onclick = (e) => {
  if (!sure) { sure = 1; e.target.textContent = 'Tap again to delete everything'; setTimeout(() => { sure = 0; e.target.textContent = 'Delete everything and start over'; }, 4000); return; }
  sure = 0; e.target.textContent = 'Delete everything and start over'; wipe(); draft = null; photo = null; text = ''; problem = ''; tab = 'today'; render(); window.scrollTo(0, 0);
};
document.addEventListener('visibilitychange', () => { if (!document.hidden && db.current && db.opened !== today()) { render(); newDay(); } });

load(); render();
detect().then(() => { if (mode === 'live') render(); newDay(); });
