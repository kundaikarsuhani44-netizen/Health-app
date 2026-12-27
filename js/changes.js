// The only changes Thoda may suggest. The AI picks an id and a size from this
// list and may explain it in its own words, but it cannot invent a new one.
// sizes: [0] tiny, [1] small, [2] full
export const CHANGES = {
  'rice-lunch': {
    about: 'less rice at lunch',
    sizes: ['Two spoons less rice at lunch', 'Leave a quarter of your usual rice at lunch', 'Half your usual rice at lunch, and more bhaji'],
  },
  'rice-dinner': {
    about: 'less rice or roti at dinner',
    sizes: ['Two spoons less rice at dinner', 'Leave a quarter of your usual rice at dinner', 'Half your usual rice at dinner, and more bhaji'],
  },
  'sugar-chai': {
    about: 'less sugar in chai or coffee',
    sizes: ['Half a spoon less sugar in your first chai', 'Half a spoon less sugar in every chai', 'One spoon less sugar in every chai'],
  },
  'snack-chai': {
    about: 'fewer biscuits, farsan or bakery snacks with chai',
    sizes: ['One biscuit fewer with evening chai', 'Roasted chana instead of biscuits with evening chai', 'No biscuits or farsan with any chai'],
  },
  'pav-breakfast': {
    about: 'less pav or bread at breakfast',
    sizes: ['Leave the last quarter of your pav at breakfast', 'One pav fewer at breakfast', 'One pav fewer, with egg or usal beside it'],
  },
  'veg-first': {
    about: 'eating vegetables before the rice; same food, new order',
    sizes: ['Two spoons of bhaji before you touch the rice', 'A katori of bhaji before the rice at lunch', 'A katori of bhaji first at lunch and dinner'],
  },
  'walk-dinner': {
    about: 'a short walk after dinner',
    sizes: ['Walk inside the house for 5 minutes after dinner', 'Walk for 10 minutes after dinner', 'Walk for 15 minutes after dinner'],
  },
  'sweet-drinks': {
    about: 'fewer cold drinks, packet juices and sweet sherbets',
    sizes: ['Pour half a glass instead of a full one', 'Nimbu pani without sugar in place of one sweet drink', 'No packet juice or cold drink today'],
  },
};
export const IDS = Object.keys(CHANGES);
export const changeText = (c) => CHANGES[c.id].sizes[c.size];
