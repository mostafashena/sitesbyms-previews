// Product search. Works on names, birds, contents and kinds, and stays quick with hundreds of products.
import { birds, kinds } from './catalog.js';

export const plain = s => String(s).toLowerCase()
  .replace(/[\u200c\u200f\u200e\s،,.]+/g, ' ').replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[أإآ]/g, 'ا').replace(/[ۀة]/g, 'ه').replace(/[\u064B-\u0655]/g, '').trim();

const cache = new WeakMap();
function fields(p) {
  let f = cache.get(p);
  if (!f) cache.set(p, f = { name: plain(p.name), rest: plain([p.use, p.contents, p.brand ?? '', kinds[p.kind], ...p.birds.map(b => birds[b].name)].join(' ')) });
  return f;
}

/** Products that contain every typed word, best match first. */
export function search(list, text) {
  const words = plain(text).split(' ').filter(Boolean);
  if (!words.length) return [...list];
  const found = [];
  list.forEach((p, i) => {
    const { name, rest } = fields(p);
    let score = 0;
    for (const w of words) {
      const hit = name.startsWith(w) ? 4 : name.includes(` ${w}`) ? 3 : name.includes(w) ? 2 : rest.includes(w) ? 1 : 0;
      if (!hit) return;
      score += hit;
    }
    found.push([score, i, p]);
  });
  return found.sort((a, b) => b[0] - a[0] || a[1] - b[1]).map(f => f[2]);
}
