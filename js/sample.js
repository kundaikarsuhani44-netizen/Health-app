// Made-up people and days, for reviewers.
import { addDays } from './store.js';
export const SETUP_SAMPLES = [
  'I am Sunita, 47, from Mapusa. Doctor said my sugar is borderline, test again in 3 months. Morning pav with chai, 2 spoons sugar. Lunch rice and fish curry, I can\'t give up rice. Evening chai with biscuits. I cook for family of five.',
  'Doctor ne bola sugar thoda high hai, 3 mahine baad test. Subah chai aur 4 biscuits, dopahar mein chawal dal, raat ko chawal aur sabzi. Ghutne mein dard hai.',
];
export const DAY_SAMPLES = [
  'Aaj lunch mein thoda kam rice khaya, bhaji pehle. Shaam ko chai aur 1 biscuit',
  'Very tired today, office late. Full rice at lunch and forgot everything',
  'Cousin ki shaadi thi, bebinca bhi khaya',
];
export function sampleWeek(t) {
  const d = (n) => addDays(t, -n);
  const day = (outcome, heard, size = 1) => ({ outcome, heard, base: { id: 'veg-first', size } });
  return {
    v: 1, offset: 0, startedOn: d(8), opened: d(1), hold: null, tried: [],
    profile: { name: 'Sunita', doctor_said: 'sugar is borderline', retest_date: addDays(t, 82), usual_food: 'Pav and chai, rice and fish curry, evening biscuits', limits: 'Cannot give up rice. Cooks for five' },
    current: { id: 'veg-first', size: 0, since: d(5) },
    days: {
      [d(8)]: day('yes', [{ when: 'Lunch', what: 'bhendi bhaji, then rice and fish curry' }]),
      [d(7)]: day('no', [{ when: 'Lunch', what: 'full rice, ate standing' }]),
      [d(6)]: day('no', [{ when: 'Dinner', what: 'pav and leftover curry' }]),
      [d(5)]: day('yes', [{ when: 'Lunch', what: 'two spoons cabbage first' }], 0),
      [d(4)]: day('yes', [{ when: 'Lunch', what: 'tendli bhaji, rice, dal' }], 0),
      [d(3)]: day('paused', [{ when: 'Dinner', what: 'wedding dinner, bebinca' }], 0),
      [d(2)]: day('yes', [{ when: 'Lunch', what: 'bhaji first, rice, fried fish' }], 0),
      [d(1)]: day('yes', [{ when: 'Lunch', what: 'bhaji first, rice, sol kadhi' }], 0),
    },
    log: [
      { date: d(3), action: 'pause', text: 'Did not count the day', why: 'A wedding is not a normal day.' },
      { date: d(6), action: 'smaller', text: 'Made it easier: two spoons of bhaji before you touch the rice', why: 'Two missed days in a row.' },
      { date: d(8), action: 'start', text: 'Started with: a katori of bhaji before the rice at lunch', why: 'You said you cannot give up rice, so the rice stays.' },
    ],
    doctor: [{ q: 'Can I keep eating rice every day?', date: d(4) }], labs: [], last: null,
  };
}
