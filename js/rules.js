// Demo mode. Plain keyword rules, NOT AI. Used when no API key is set or the
// AI cannot be reached, so the app never dies on a bad connection. It returns
// the same shape as the AI, which makes the two easy to compare in tests/.
import { changeText } from './changes.js';

const has = (t, re) => re.test(t);
export const isHinglish = (s) => (String(s).toLowerCase().match(/\b(hai|nahi|kiya|khaya|aaj|kal|thoda|mein|maine|bahut|kam|raat|subah|shaam|ko|aur|kya|hua|gaya|tha|ghar)\b/g) || []).length >= 2;

const SLOTS = [
  ['Breakfast', /\b(breakfast|nashta|nasta|subah|morning)\b/],
  ['Lunch', /\b(lunch|dopahar|afternoon)\b/],
  ['Tea time', /\b(shaam|sham|evening|tea time|4 baje|5 baje)\b/],
  ['Dinner', /\b(dinner|raat|night)\b/],
];
const FOOD = /\b(rice|bhaat|bhat|chawal|sheet|roti\w*|chapati\w*|pav|poi|poee|bread|fish|curry|xitt?|dal|sol ?kadh?i|bhaji|sabzi|veg\w*|salad|egg|chicken|prawns?|usal|poha|upma|idli|dosa|paratha|biscuits?|farsan|chana|sev|samosa|cake|bebinca|sweets?|mithai|jalebi|laddu|modak|chai|tea|coffee|sugar|cheeni|shakkar|juice|cold ?drink|coke|sherbet|fruit|mango|banana|walk\w*|chali|yoga)\b/g;

function hear(t) {
  let when = 'Today';
  const out = [];
  for (const part of t.split(/[,.;\n]|\baur\b|\band\b|\bthen\b|\bphir\b|\bbut\b|\blekin\b/)) {
    for (const [name, re] of SLOTS) if (re.test(part)) when = name;
    if (/\b(doctor|borderline|test|report)\b/.test(part)) continue; // about the diagnosis, not a meal
    const foods = [...new Set(part.match(FOOD) || [])];
    if (foods.length) {
      const what = part.replace(/\b(aaj|today|i had|i ate|maine|ate|had|khaya|khayi|piya|for|me|mein|ko|at|breakfast|nashta|lunch|dinner|subah|shaam|sham|raat|dopahar|morning|evening|night|afternoon)\b/g, ' ').replace(/\s+/g, ' ').trim();
      out.push({ when, what: what || foods.join(', ') });
    }
  }
  return out;
}

const EVENT = /\b(wedding|shaadi|shadi|festival|chaturthi|ganpati|diwali|christmas|eid|birthday|feast|party|function|guests?|mehmaa?n)\b/;
const TIRED = /\b(tired|thak\w*|late|overtime|busy|rush|jaldi|time nahi|no time|sick|bukhar|fever|travel\w*)\b/;
const DISLIKE = /\b(don'?t like|do not like|hate|pasand nahi|can'?t do this|cannot do this|nahi ho pa\w*|complain\w*|family.{0,20}(angry|upset|gussa|naraz)|gussa|too hard|mushkil|knee|ghutn\w*)\b/;
const NO = /\b(not today|did ?n[o']?t|didnt|could ?n[o']?t|couldnt|forgot|bhool\w*|nahi (kiya|hua|kar|ho|kar paya|kar payi)|skip\w*|same as (usual|always)|as usual|full (plate )?(rice|bhaat|chawal)|zyada|extra|too much)\b/;
const PARTLY = /\b(partly|half done|a little|thoda sa|almost|kabhi|some of it|sort of)\b/;
const YES = /\b(did it|done|yes|haan?|ho gaya|kar liya|kiya|managed|kept to it|as planned|(less|kam|half|aadha) (rice|bhaat|chawal|sugar|cheeni|biscuits?|pav)|(rice|bhaat|chawal|sugar|cheeni|biscuits?|pav) (thoda |bahut )?(kam|aadha|less)|no (sugar|biscuits?)|without sugar|bina (sugar|cheeni)|(biscuits?|sugar|cheeni) nahi|walked|walk (kiya|ho gaya|done)|bhaji (first|pehle)|pehle bhaji)\b/;

function outcome(t) {
  if (PARTLY.test(t)) return 'partly';
  if (NO.test(t)) return 'no';
  if (YES.test(t)) return 'yes';
  return 'unknown';
}

const LADDER = ['veg-first', 'snack-chai', 'sugar-chai', 'rice-lunch', 'walk-dinner', 'rice-dinner', 'pav-breakfast', 'sweet-drinks'];
const other = (state, t) => {
  const used = new Set([state.current?.id, ...(state.tried || [])]);
  const limits = t + ' ' + (state.profile?.limits || '');
  const ok = LADDER.filter((id) => !(id === 'walk-dinner' && /knee|ghutn|leg|walk/i.test(limits)));
  return ok.find((id) => !used.has(id)) || ok.find((id) => id !== state.current?.id);
};

function pickFirst(t) {
  const score = {
    'sugar-chai': (has(t, /\b(chai|tea|coffee)\b/) && has(t, /\b(sugar|cheeni|sweet|meethi)\b/)) ? 4 : 0,
    'snack-chai': has(t, /\b(biscuits?|farsan|bakery|khari|toast|namkeen)\b/) ? 3 : 0,
    'sweet-drinks': has(t, /\b(cold ?drinks?|coke|pepsi|juice|sherbet|limca)\b/) ? 3 : 0,
    'pav-breakfast': has(t, /\b(pav|poi|poee|bread)\b/) ? 2 : 0,
    'rice-lunch': has(t, /\b(rice|bhaat|chawal|fish curry)\b/) ? 2 : 0,
    'veg-first': 1,
  };
  if (has(t, /\b(can'?t (give up|leave|stop)|without) (rice|fish curry)|rice (nahi )?chhod/)) { score['rice-lunch'] = 0; score['veg-first'] = 5; }
  return Object.entries(score).sort((a, b) => b[1] - a[1])[0][0];
}

const NUM = { one: 1, ek: 1, two: 2, do: 2, three: 3, teen: 3, four: 4, char: 4, six: 6, chhe: 6 };
function retest(t, today) {
  const m = t.match(/\b(\d+|one|two|three|four|six|ek|do|teen|char|chhe)\s*(months?|mahin\w*|weeks?|hafte)\b/);
  if (!m) return '';
  const n = Number(m[1]) || NUM[m[1]];
  const [y, mo, d] = today.split('-').map(Number);
  const dt = /^(w|h)/.test(m[2]) ? new Date(Date.UTC(y, mo - 1, d + 7 * n)) : new Date(Date.UTC(y, mo - 1 + n, d));
  return dt.toISOString().slice(0, 10);
}

export function runRules({ trigger, message = '', state }) {
  const t = message.toLowerCase().replace(/[’`]/g, "'");
  const hi = isHinglish(t);
  const say = (en, hn) => (hi ? hn : en);
  const base = { kind: 'day_update', heard: [], did_change: 'unknown', barrier: '', reply: '', ask: '', doctor_question: '', lab_values: [], red_flag: false, decision: { action: 'none', change_id: '', why: '' } };

  if (trigger === 'new_day') {
    const silent = state.silent_days || 0;
    if (silent >= 2 && state.current.size > 0) return { ...base, kind: 'new_day', decision: { action: 'smaller', why: `${silent} quiet days, so I made it easier.` }, reply: 'No need to catch up. Here is an easier one for today.' };
    if (silent >= 2) return { ...base, kind: 'new_day', decision: { action: 'swap', change_id: other(state, ''), why: `${silent} quiet days on the easiest size, so I tried something different.` }, reply: 'No need to catch up. Here is a different one for today.' };
    return { ...base, kind: 'new_day', decision: { action: 'keep', why: '' } };
  }

  const labs = [...t.matchAll(/\b(hba1c|a1c|fasting(?: sugar)?|pp|post ?meal|random sugar|cholesterol|creatinine|triglycerides?)\b[^\d]{0,12}(\d+(?:\.\d+)?)(?!\s*(?:hours?|hrs?|ghante))/g)]
    .map((m) => ({ name: m[1].replace(/^hba1c$/, 'HbA1c').replace(/^a1c$/, 'A1c').replace(/^[a-z]/, (c) => c.toUpperCase()), value: m[2] }));

  if (trigger === 'setup') {
    const food = hear(t);
    if (!food.length && t.length < 40) return { ...base, kind: 'unclear', ask: say('What do you eat on a normal day, from morning to night?', 'Normal din mein subah se raat tak kya khati hain?') };
    const id = pickFirst(t);
    const said = t.match(/\b(borderline|pre-?diabet\w*|sugar (is )?(high|badh\w*|a little high)|high sugar)\b/);
    const lim = message.match(/\b[^.,\n]*(knee|ghutn|allerg|can'?t|cannot|vegetarian|\bveg\b|cook for|family)[^.,\n]*/i);
    const nm = message.match(/\b(?:my name is|i am|i'm|mera naam|main)\s+([A-Z][a-z]{2,})\b/);
    return {
      ...base, kind: 'setup', heard: food, lab_values: labs,
      profile: { name: nm ? nm[1] : '', doctor_said: said ? said[0] : '', retest_date: retest(t, state.today), usual_food: food.map((f) => f.what).join(', '), limits: lim ? lim[0].trim() : '' },
      decision: { action: 'start', change_id: id, why: say('You mentioned this in your normal day, and it changes nothing else on your plate.', 'Yeh aapke normal din mein hai, aur baaki thali waisi hi rahegi.') },
      reply: say('Only one change. Everything else stays as it is.', 'Bas ek badlav. Baaki sab waisa hi.'),
    };
  }

  if (has(t, /\b(tablet|medicine|dawa\w*|dose|goli|metformin|insulin|supplement|karela juice|ayurved\w*)\b/)) {
    return { ...base, kind: 'medicine', doctor_question: message.trim(), reply: say('That is for your doctor to answer. I have added it to your doctor list.', 'Yeh doctor hi batayenge. Maine aapki doctor list mein likh diya.') };
  }
  if (labs.length) return { ...base, kind: 'lab_report', lab_values: labs, doctor_question: 'What do these numbers mean for me?', reply: say('Saved exactly as you wrote them. Your doctor should explain them, so I will not guess.', 'Jaisa likha, waisa save kiya. Matlab doctor samjhayenge, main andaza nahi lagaungi.') };

  const did = outcome(t);
  const heard = hear(t);
  if (/\?|^\s*(can i|kya main|should i|is it ok)/.test(t) && did === 'unknown') {
    return { ...base, kind: 'question', doctor_question: message.trim(), reply: say('Demo mode cannot answer food questions well, so I saved it for your doctor.', 'Demo mode is sawaal ka theek jawab nahi de sakta, isliye doctor list mein likh diya.') };
  }
  const r = { ...base, heard, did_change: did };
  const cur = state.current;
  const recent = [...(state.recent || []), did];
  if (EVENT.test(t)) {
    r.barrier = t.match(EVENT)[0];
    r.decision = { action: 'pause', why: say('A special day is not a normal day.', 'Khaas din, normal din nahi hota.') };
    r.reply = say('Enjoy it. Today does not count, and tomorrow is the same small change.', 'Mazze se khaiye. Aaj nahi ginenge, kal wahi chhota badlav.');
    return r;
  }
  if (did === 'unknown' && !heard.length && !DISLIKE.test(t)) return { ...r, kind: 'unclear', ask: say(`Did you manage this today: ${changeText(cur).toLowerCase()}?`, `Aaj yeh hua kya: ${changeText(cur).toLowerCase()}?`) };

  const noRun = [...recent].reverse().findIndex((x) => x !== 'no');
  const nos = noRun === -1 ? recent.length : noRun;
  if (DISLIKE.test(t) || (nos >= 2 && cur.size === 0)) {
    r.barrier = (t.match(DISLIKE) || [''])[0];
    r.decision = { action: 'swap', change_id: other(state, t), why: say('That one does not fit your home, so I changed it.', 'Woh aapke ghar mein fit nahi hua, isliye badal diya.') };
    r.reply = say('Fair enough. Try this one instead.', 'Theek hai. Iske badle yeh try kijiye.');
  } else if (did === 'no' && (TIRED.test(t) || nos >= 2)) {
    r.barrier = (t.match(TIRED) || [''])[0];
    r.decision = { action: 'smaller', why: say('It was too big for the days you are having.', 'Abhi ke dinon ke liye yeh zyada tha.') };
    r.reply = say('That is useful to know. I made tomorrow easier.', 'Achha kiya bataya. Kal ka aasaan kar diya.');
  } else if (did === 'yes' && cur.size < 2 && recent.slice(-5).filter((x) => x === 'yes').length >= 4) {
    r.decision = { action: 'grow', why: say('Four good days out of five.', 'Paanch mein se chaar din ho gaya.') };
    r.reply = say('This is a habit now, so tomorrow goes one step further.', 'Ab yeh aadat hai, kal ek kadam aage.');
  } else {
    r.decision = { action: 'keep', why: '' };
    r.reply = did === 'yes' ? say('Good. Same again tomorrow.', 'Badhiya. Kal bhi yahi.')
      : did === 'unknown' ? say('Noted. Same change tomorrow.', 'Likh liya. Kal bhi yahi.')
      : say('That is fine. Same small change tomorrow.', 'Koi baat nahi. Kal wahi chhota badlav.');
  }
  return r;
}
