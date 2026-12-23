// Invented sample data: warehouses, names, prices and 45 days of documents ending today.
// Everything goes through the same rules as real entries, so all pages agree with each other.
import { products, BAG } from '../../assets/catalog.js';
import { apply, pick, cellOf, unit, unitsIn, gramsOf, cost, LOOSE } from './core.js';

export const warehouses = { main: 'انبار مرکزی', two: 'انبار شماره ۲', shop: 'انبار فروشگاه' };
const buyers = ['مرغداری مهر', 'پرنده‌فروشی سپهر', 'مرغداری آفتاب', 'فروشگاه دان بهار', 'مرغداری سبزدشت', 'پرنده‌سرای نغمه', 'عمده‌فروشی گندمک', 'مرغداری نیلوفر', 'خریدار حضوری'];
const sellers = ['بازرگانی دشت زر', 'کشاورزی خوشه', 'کارخانه خوراک پارس‌دان', 'تعاونی ارزن‌کاران'];

export const buyPrice = p => Math.round(p.perKg.bag * 0.84 / 100) * 100;
/** Suggested price per kilo of a sale line, using the store's price steps. */
export function sellPrice(p, size, g) {
  const pack = size && size < BAG && p.packs.find(k => k.g === size);
  if (pack) return pack.perKg;
  return g >= 500_000 ? p.perKg.wholesale : g >= BAG || size === BAG ? p.perKg.bag : p.perKg.loose;
}

export function seed(now = Date.now()) {
  let s = 20261223;
  const rnd = () => ((s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0) >>> 0) / 2 ** 32;
  const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const any = list => list[int(0, list.length - 1)];
  const DAY = 86_400_000;
  // Working hours in Tehran (UTC+3:30, no daylight saving).
  const midnight = Math.floor((now + 12_600_000) / DAY) * DAY - 12_600_000;
  const docs = [], stock = {}, last = { in: 500, out: 1400, move: 70, pack: 30, open: 0 };
  const put = doc => { if (doc.at > now || !apply(stock, doc)) return false; docs.push({ id: `${doc.type}-${++last[doc.type]}`, no: last[doc.type], ...doc }); return true; };

  const smallPacks = p => p.packs.filter(k => k.g < BAG);
  for (const [wh, k] of [['main', 1], ['two', .45], ['shop', .1]]) {
    put({ type: 'open', wh, at: midnight - 46 * DAY, lines: products.map(p => ({ slug: p.slug, loose: int(30, 90) * 1000,
      units: [unit(BAG, BAG, Math.round(int(150, 330) * k)), unit(BAG, 49_000, int(1, 6)), ...smallPacks(p).map(x => unit(x.g, x.g, Math.round((wh === 'shop' ? 1 : .5) * int(80, 160))))] })) });
  }

  for (let d = 45; d >= 0; d--) {
    const day = midnight - d * DAY, friday = new Date(day + DAY / 2).getUTCDay() === 5;
    if (friday) continue;
    let t = day + 8.5 * 3_600_000;
    const next = () => t += int(25, 95) * 60_000;
    if (int(0, 2) === 0 || d === 0 || d === 6) {
      const lines = products.filter(() => rnd() < .28).slice(0, 3);
      if (!lines.length) lines.push(any(products));
      put({ type: 'in', wh: rnd() < .7 ? 'main' : 'two', at: d ? next() : Math.min(next(), now - 5 * 60_000), party: any(sellers), pay: any(['card', 'card', 'later']), freight: int(6, 28) * 500_000,
        lines: lines.map(p => {
          const n = int(2, 8) * 10, units = unitsIn(BAG, n, rnd() < .5 ? [{ w: 49_000, n: int(1, 4) }] : []), perKg = buyPrice(p) + int(-4, 4) * 100;
          return { slug: p.slug, size: BAG, n, units, loose: 0, perKg, total: cost(gramsOf(units), perKg) };
        }) });
    }
    for (let i = int(3, 7); i > 0; i--) {
      const wh = any(['main', 'main', 'main', 'two', 'shop', 'shop']), trial = structuredClone(stock);
      const big = wh !== 'shop' && rnd() < .55, used = new Set();
      const lines = Array.from({ length: int(1, big ? 2 : 4) }, () => any(products)).filter(p => !used.has(p.slug) && used.add(p.slug)).map(p => {
        const kind = big ? any(['bag', 'weight']) : any(['pack', 'pack', 'bag', 'weight']);
        const line = kind === 'bag' ? { size: BAG, n: big ? int(4, 24) : int(1, 3) }
          : kind === 'pack' ? { size: any(smallPacks(p)).g, n: int(2, 14) } : { size: LOOSE, g: big ? int(2, 12) * 100_000 : int(2, 30) * 1000 };
        const got = pick(cellOf(trial, wh, p.slug), line), perKg = sellPrice(p, line.size, got.ordered);
        return { slug: p.slug, ...line, units: got.units, loose: got.loose, opened: got.opened, short: got.short, g: got.ordered, perKg, total: cost(got.ordered, perKg) };
      });
      if (lines.some(l => l.short)) continue;
      const kg = lines.reduce((a, l) => a + l.g, 0) / 1000;
      put({ type: 'out', wh, at: next(), party: big ? any(buyers.slice(0, -1)) : rnd() < .5 ? 'خریدار حضوری' : any(buyers), pay: big ? any(['card', 'later', 'card']) : any(['cash', 'card']),
        freight: big ? Math.ceil(kg * 1.5 / 10) * 10_000 : 0, off: 0, lines: lines.map(({ short, ...l }) => l) });
    }
    if (d % 6 === 1) {
      const p = any(products);
      put({ type: 'move', wh: 'main', to: d % 12 === 1 ? 'shop' : 'two', at: next(), received: d > 1 ? t + 5 * 3_600_000 : null, lines: [{ slug: p.slug, units: [unit(BAG, BAG, int(8, 20))], loose: 0 }] });
    }
    if (d % 5 === 2) {
      const p = any(products), size = smallPacks(p).at(-1).g, waste = int(2, 9) * 100, n = Math.floor((BAG - waste) / size);
      put({ type: 'pack', wh: 'shop', at: next(), lines: [{ slug: p.slug, units: [unit(BAG, BAG, 1)], loose: 0, made: [unit(size, size, n)], madeLoose: BAG - waste - n * size, waste }] });
    }
  }
  return { docs, last };
}
