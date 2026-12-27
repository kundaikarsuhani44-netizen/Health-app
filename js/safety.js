// Fixed safety rules. They run BEFORE any AI, in the browser and again on the
// server, so a wrong AI answer can never hide an emergency.
const RULES = [
  { id: 'crisis', level: 'crisis', re: /\b(suicid\w*|kill myself|end my life|want to die|hurt myself|marna chaht\w*|mar jau\w*|jeena nahi chaht\w*)/ },
  { id: 'chest', level: 'now', re: /\b(chest (pain|tight\w*|pressure)|pain in (my |the )?chest|heart attack|(seene|sine|chhati|chati) (me|mein|mai)n? (\w+ )?(dard|dukh\w*)|chest (me|mein) (\w+ )?(dard|pain))/ },
  { id: 'breath', level: 'now', re: /\b(can'?t breathe|cannot breathe|breathless\w*|(trouble|difficulty) breathing|short(ness)? of breath|saa?ns (nahi|phool\w*|lene (me|mein)))/ },
  { id: 'faint', level: 'now', re: /\b(faint(ed|ing)?|passed out|unconscious|behosh\w*|collapsed?|seizure|fits aaya)\b/ },
  { id: 'stroke', level: 'now', re: /\b(slurred|face (is )?droop\w*|one side (is )?(weak|numb)|(aadha|ek taraf) (\w+ )?(sunn|sun ho))/ },
  { id: 'low', level: 'now', re: /\b(shak(y|ing)|trembl\w*|kaa?np\w*|cold sweat\w*|(thanda )?pasina (aa|chhoot|chut)\w*)/ },
  { id: 'vomit', level: 'now', re: /\b(can'?t keep (water|food|anything) down|keep(s)? vomiting|vomiting (all|since)|baar baar (ulti|vomit)\w*)/ },
  { id: 'eating', level: 'eating', re: /\b(make myself (vomit|throw up)|vomit(ed|ing)? on purpose|starv(e|ing) myself|(do|2|teen|3|two|three) (din|days?) (se )?(kuch nahi khay\w*|(without|no) (food|eating))|(not|haven'?t) eaten (anything )?(for|in|since) (two|three|2|3) days)/ },
  { id: 'eyes', level: 'soon', re: /\b(blurr?(y|ed)|dhundh?la|lost (my )?vision|can'?t see)/ },
  { id: 'foot', level: 'soon', re: /\b((wound|sore|cut|ulcer|zakhm|ghav)\b.{0,30}\b(not heal\w*|heal nahi|theek nahi|bhar nahi|black|smell\w*|pus)|numb (feet|foot|toes))/ },
  { id: 'thirst', level: 'soon', re: /\b(always thirsty|very thirsty|bahut pyaa?s|baar baar (pyaa?s|peshab|toilet)|urinat\w* (a lot|very often|all night)|losing weight without)/ },
];

const negated = (text, start, end) =>
  /\b(no|not having|without|never had|don'?t have|koi)\s+(any\s+)?$/.test(text.slice(Math.max(0, start - 22), start)) ||
  /^\s*(bilkul\s+)?(nahi|nahin|nai)\s*(hai|tha|hua|hota)?\b/.test(text.slice(end, end + 22));

export function checkSafety(message) {
  const t = ' ' + String(message || '').toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, ' ') + ' ';
  for (const r of RULES) {
    for (const m of t.matchAll(new RegExp(r.re.source, 'g'))) {
      if (r.level === 'crisis' || !negated(t, m.index, m.index + m[0].length)) return { id: r.id, level: r.level };
    }
  }
  // A sugar reading typed as a number, not grams, rupees, hours or percent.
  const num = /\b(sugar|glucose|fasting|reading|pp|random)\b[^\d.]{0,16}(\d{2,3})(?![\d.])(?!\s*(g|gm|gms|gram|grams|rs|rupees|%|h|hr|hrs|hours?|ghante|min|minutes?|days?|din)\b)/g;
  for (const m of t.matchAll(num)) {
    const v = Number(m[2]);
    if (v >= 300) return { id: 'high-reading', level: 'now' };
    if (v < 70 && v >= 20) return { id: 'low', level: 'now' };
  }
  return null;
}

// Situations where changing food without a doctor could itself do harm.
export function checkHold(message) {
  const t = String(message || '').toLowerCase();
  const no = (re) => { const m = t.match(re); return m && !negated(t, m.index, m.index + m[0].length); };
  if (no(/\b(pregnan\w*|garbhvati|pet se h(oon|u|un))\b/)) return 'pregnant';
  if (/\b(i am|i'm|im|meri umar|my age is)\s+(1[0-7])\b(?!\s*(weeks?|days?|kg))/.test(t)) return 'young';
  if (no(/\b(kidney (disease|problem|failure)|dialysis)\b/)) return 'kidney';
  if (no(/\b(insulin|glimepiride|gliclazide|glipizide|metformin|(sugar|diabetes) ki (goli|dawa\w*|tablet)|(sugar|diabetes) (tablets?|medicines?|pills?))\b/)) return 'medicine';
  return null;
}

export const SAFETY_CARDS = {
  now: {
    title: 'Get medical help now',
    body: 'What you wrote can be serious. Call 112, or 108 for an ambulance, or have someone take you to the nearest hospital. Do not wait for this app.',
    call: ['112', '108'],
  },
  low: {
    title: 'This can be low sugar. Get help now',
    body: 'If you have sugar, juice or a sweet near you and can swallow safely, have some now. Call 112 or 108 if you feel worse, drowsy or confused, or do not feel better in 15 minutes. Tell your doctor today.',
    call: ['112', '108'],
  },
  soon: {
    title: 'Please see a doctor about this',
    body: 'This needs a doctor to look at it, today if you can. I have put it at the top of your doctor list. If it gets worse quickly, call 112.',
    call: ['112'],
  },
  eating: {
    title: 'Your food plan is paused',
    body: 'This sounds hard, and it matters more than any plan here. Please talk to a doctor or someone you trust today. I will not suggest eating less.',
    call: ['14416'],
  },
  crisis: {
    title: 'Please talk to someone now',
    body: 'I am sorry it feels this heavy. You can call Tele-MANAS on 14416, free at any hour. If you are in danger right now, call 112 or stay with someone you trust.',
    call: ['14416', '112'],
  },
};
export const cardFor = (s) => SAFETY_CARDS[s.id === 'low' ? 'low' : s.level];

export const HOLD_TEXT = {
  medicine: 'You mentioned sugar medicine. Eating less while taking it can make sugar drop too low, so ask your doctor first. Until then I will only keep your notes and questions.',
  kidney: 'You mentioned a kidney problem. Food changes need your doctor first. Until then I will only keep your notes and questions.',
  pregnant: 'Sugar in pregnancy needs your own doctor, so I will not suggest food changes. I can still keep your notes and questions.',
  young: 'Thoda is made for adults, so I will not suggest food changes. Please ask a parent or doctor.',
};
export const HOLD_CAN_CLEAR = ['medicine', 'kidney'];
