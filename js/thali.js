// Draws the plate. The item being changed is ringed in turmeric, with a dashed
// outline of the usual amount so the size of the change can be seen.
const ring = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#f2b01e" stroke-width="5"/>`;
const ghost = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#7a1240" stroke-width="2.5" stroke-dasharray="6 6"/>`;
const katori = (cx, cy, fill, bits = '', r = 42) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#aab6bc"/><circle cx="${cx}" cy="${cy}" r="${r - 5}" fill="#f4f7f8"/><circle cx="${cx}" cy="${cy}" r="${r - 9}" fill="${fill}"/>${bits}`;

function rice(scale) {
  let grains = '';
  for (let i = 0; i < 46; i++) {
    const a = i * 2.4, d = 5.6 * Math.sqrt(i) * 1.15;
    grains += `<ellipse cx="${200 + Math.cos(a) * d}" cy="${236 + Math.sin(a) * d}" rx="5" ry="2.1" transform="rotate(${i * 47} ${200 + Math.cos(a) * d} ${236 + Math.sin(a) * d})" fill="${i % 3 ? '#fff' : '#ead9c8'}"/>`;
  }
  return `<g class="food" style="transform:scale(${scale})"><circle cx="200" cy="236" r="58" fill="#f6ebdf"/><circle cx="196" cy="230" r="46" fill="#fdf7f0"/>${grains}</g>`;
}
const fish = `<g transform="translate(286 262) rotate(-62)"><path d="M-40 0C-22-20 14-20 32 0C14 20-22 20-40 0Z" fill="#c9502a"/><path d="M-36 0L-58-14V14Z" fill="#a63d1d"/><circle cx="20" cy="-4" r="3" fill="#2a0d1a"/><path d="M4-11Q-3 0 4 11M-9-11Q-16 0-9 11M-21-8Q-27 0-21 8" stroke="#f2b01e" stroke-width="2.5" fill="none"/></g>`;
const pav = (x, y) => `<g transform="translate(${x} ${y})"><rect x="-32" y="-27" width="64" height="54" rx="17" fill="#c98035"/><rect x="-26" y="-22" width="52" height="36" rx="13" fill="#e2a356"/><path d="M-14-13H10" stroke="#f3cd93" stroke-width="5" stroke-linecap="round"/></g>`;
const biscuit = (x, y, o = 1) => `<g transform="translate(${x} ${y})" ${o ? '' : 'opacity=".95"'}><circle r="19" fill="${o ? '#c98035' : 'none'}" stroke="${o ? '#a9651f' : '#fff'}" stroke-width="2.5" ${o ? '' : 'stroke-dasharray="5 5"'}/>${o ? '<g fill="#8a4d12"><circle cx="-6" cy="-5" r="2"/><circle cx="6" cy="-5" r="2"/><circle cx="0" cy="6" r="2"/></g>' : ''}</g>`;
const bhajiBits = (cx, cy) => [[-14, -8], [6, -16], [15, 4], [-4, 8], [-18, 10], [8, 18]].map(([x, y], i) => `<rect x="${cx + x - 6}" y="${cy + y - 3}" width="14" height="6" rx="3" fill="${i % 2 ? '#8cc152' : '#f0dfa8'}" transform="rotate(${i * 35} ${cx + x} ${cy + y})"/>`).join('');
const chai = (x, y) => `<g transform="translate(${x} ${y})"><path d="M-25-34H25L18 34H-18Z" fill="#fff" opacity=".35"/><path d="M-22-20H22L17 31H-17Z" fill="#b8703a"/><path d="M-25-34H25L18 34H-18Z" fill="none" stroke="#fff" stroke-width="3"/><path d="M-22-20H22" stroke="#dca06b" stroke-width="5"/></g>`;
const plate = (body) => `<circle cx="200" cy="200" r="176" fill="#5b0b2f"/><circle cx="200" cy="194" r="174" fill="#b9c4c9"/><circle cx="200" cy="194" r="166" fill="#eef2f4"/><circle cx="200" cy="194" r="151" fill="#d3dbdf"/><path d="M78 118A145 145 0 0 1 180 50" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none"/>${body}`;

export function thali(change) {
  const id = change?.id, z = change?.size ?? 1;
  const isRice = id === 'rice-lunch' || id === 'rice-dinner';
  const label = change ? 'A steel thali with the item to change ringed in yellow' : 'A steel thali with rice, fish curry, bhaji and sol kadhi';
  let art;
  if (id === 'sugar-chai' || id === 'snack-chai' || id === 'sweet-drinks') {
    const n = id === 'snack-chai' ? [2, 0, 0][z] : 3;
    const bis = [[238, 176], [274, 204], [236, 226]].map(([x, y], i) => biscuit(x, y, i < n).replace('stroke="#fff"', 'stroke="#7a1240"')).join('');
    const chana = id === 'snack-chai' && z === 1 ? Array.from({ length: 18 }, (_, i) => `<circle cx="${252 + Math.cos(i * 2.4) * 6.5 * Math.sqrt(i)}" cy="${202 + Math.sin(i * 2.4) * 6.5 * Math.sqrt(i)}" r="6.5" fill="${i % 2 ? '#d79a3c' : '#b97a22'}"/>`).join('') : '';
    const spoon = id === 'sugar-chai' ? `<g transform="translate(150 292) rotate(-14)"><rect x="24" y="-4" width="96" height="8" rx="4" fill="#8d9ba2"/><ellipse rx="30" ry="19" fill="#8d9ba2"/><ellipse class="food" rx="22" ry="13" fill="#fff" style="transform:scale(${[.8, .62, .35][z]})"/><ellipse rx="22" ry="13" fill="none" stroke="#7a1240" stroke-width="2.5" stroke-dasharray="5 5"/></g>` : '';
    const glass = id === 'sweet-drinks' ? chai(142, 178).replace('#b8703a', '#e8632b').replace('#dca06b', '#ffa36b') : chai(142, 178);
    art = plate(`<g transform="translate(142 178) scale(1.45) translate(-142 -178)">${glass}</g>${chana || bis}${spoon}${id === 'snack-chai' ? ring(252, 202, 66) : ring(142, 178, 68)}`);
  } else if (id === 'pav-breakfast') {
    art = plate(`${pav(150, 170)}<g opacity="${z ? .3 : 1}">${pav(222, 182)}</g>${katori(196, 268, '#b5651d', bhajiBits(196, 268))}${ring(z ? 222 : 150, z ? 182 : 170, 52)}`);
  } else {
    const sc = isRice ? [.9, .76, .56][z] : 1;
    art = plate(`${rice(sc)}${isRice ? ghost(200, 236, 58) + ring(200, 236, 68) : ''}${katori(110, 176, '#d9632b', '<circle cx="104" cy="168" r="5" fill="#f2b01e"/><circle cx="121" cy="183" r="4" fill="#f2b01e"/>')}${katori(200, 122, '#4f8a2b', bhajiBits(200, 122))}${katori(290, 176, '#d76a94', '<path d="M276 172q14-10 28 4" stroke="#f3b6cd" stroke-width="4" fill="none"/>')}${fish}${id === 'veg-first' ? ring(200, 122, 50) : ''}`);
    if (id === 'walk-dinner') art += [[318, 338, 20], [350, 316, 24], [356, 356, 20]].slice(0, z + 1).map(([x, y, r]) => `<g transform="translate(${x} ${y}) rotate(${r})"><ellipse rx="11" ry="17" fill="#f2b01e"/><ellipse cy="25" rx="8" ry="8" fill="#f2b01e"/></g>`).join('');
  }
  return `<svg class="thali" viewBox="14 14 372 372" role="img" aria-label="${label}">${art}</svg>`;
}

// One bowl per day: full, half, empty, feast day, or no word.
export function bowl(o) {
  const lvl = { yes: 22, partly: 12, no: 0 }[o] ?? 0;
  const quiet = !o || o === 'unknown';
  return `<svg viewBox="0 0 60 44" aria-hidden="true"><defs><clipPath id="b"><path d="M5 10H55A25 25 0 0 1 5 10Z"/></clipPath></defs><path d="M5 10H55A25 25 0 0 1 5 10Z" fill="var(--panel)"/>${o === 'paused' ? '<path d="M30 14l3 6 7 1-5 4 1 7-6-3-6 3 1-7-5-4 7-1z" fill="var(--link)"/>' : `<rect clip-path="url(#b)" x="0" y="${36 - lvl * 1.15}" width="60" height="${lvl * 1.15}" fill="#f2b01e"/>`}<path d="M5 10H55A25 25 0 0 1 5 10Z" fill="none" stroke="var(--link)" stroke-width="3" ${quiet ? 'stroke-dasharray="4 5" opacity=".6"' : ''}/></svg>`;
}
