// Invented sample data: warehouses, names, prices and 45 days of documents ending today.
// Everything goes through the same rules as real entries, so all pages agree with each other.
import { products as catalog, BAG, kinds, birds } from '../../assets/catalog.js';
import { withCodes, freeCell } from './products-core.js';
import { allHeld, CART_MS, pickAll, paidShare, siteLine } from './orders-core.js';
import { roles } from './access-core.js';
import { apply, pick, cellOf, unit, weightOf, gramsOf, cost, LOOSE } from './core.js';

export const warehouses = { main: 'انبار مرکزی', two: 'انبار شماره ۲', shop: 'انبار فروشگاه' };
const buyers = ['مرغداری مهر', 'پرنده‌فروشی سپهر', 'مرغداری آفتاب', 'فروشگاه دان بهار', 'مرغداری سبزدشت', 'پرنده‌سرای نغمه', 'عمده‌فروشی گندمک', 'مرغداری نیلوفر', 'خریدار حضوری'].map((name, i) => ({ id: `c${i + 1}`, name, phone: '', address: '' }));
const sellers = ['بازرگانی دشت زر', 'کشاورزی خوشه', 'کارخانه خوراک پارس‌دان', 'تعاونی ارزن‌کاران'].map((name, i) => ({ id: `s${i + 1}`, name, phone: '', address: ['مشهد', 'گرگان', 'تهران', 'اصفهان'][i] }));

/** The store's catalogue in the panel's shape. The store has no loose price, so the sample takes 10% over the bag price. Every size, loose stock and wholesale has its own price per kilo. */
const starter = () => catalog.map((p, i) => withCodes({
  slug: p.slug, code: String(101 + i), name: p.name, kind: p.kind, birds: [...p.birds], text: p.text, use: p.use, contents: p.contents, tone: p.tone, active: true, site: true,
  gallery: ['sack', 'mac', 'bowl'].map(v => `${p.slug}-${v}`), wholesale: p.perKg.wholesale,
  packs: p.packs.map(k => ({ g: k.g, perKg: k.perKg ?? p.perKg.bag, code: '', photo: `${p.slug}-${k.g >= BAG ? 'sack' : 'pouch'}`, on: true, site: true })),
  loose: { perKg: Math.round(p.perKg.bag * 1.1), code: '', photo: `${p.slug}-mac` } }));

/** More varieties and grades of the same goods, so the panel can be tried with over 200 products. They have opening stock and few sales. */
function varieties(base) {
  const mix = (...lists) => lists.reduce((all, list) => all.flatMap(a => list.map(b => [...a, b])), [[]]).map(x => x.filter(Boolean).join('، '));
  const grade = ['درجه ۱', 'درجه ۲', 'ممتاز'], origin = ['ایرانی', 'اوکراینی', 'هندی', 'چینی'];
  const kinds = { millet: mix(origin, grade, ['', 'بوجاری شده']), mix: mix(['اقتصادی', 'ویژه', 'پرورشی', 'زمستانی', 'تابستانی', 'دوره جوجه‌کشی', 'دوره پر ریزی'], grade), feed: mix(['پیش‌دان', 'میان‌دان', 'پس‌دان'], ['پلت', 'کرامبل', 'آردی'], ['', 'ویتامینه']) };
  const corn = mix(['ریز', 'متوسط', 'درشت'], origin); let n = 200;
  return base.flatMap(p => (p.slug === 'cracked-corn' ? corn : kinds[p.kind]).map((v, i) => {
    const k = 1 + ((i * 7) % 11 - 5) / 50, at = x => Math.round(x * k / 10) * 10, code = String(++n);
    return withCodes({ ...structuredClone(p), slug: `v${code}`, code, name: `${p.name} ${v}`, site: false, wholesale: at(p.wholesale), packs: p.packs.map(x => ({ ...x, code: '', site: false, perKg: at(x.perKg) })), loose: { ...p.loose, code: '', perKg: at(p.loose.perKg) } });
  }));
}

const lists = () => ({ kinds: { ...kinds }, birds: Object.fromEntries(Object.entries(birds).map(([k, b]) => [k, b.name])) });
/** Sample users. Their names say the job, so nobody is taken for a real person. */
const sampleUsers = () => [
  { id: 'u1', name: 'امیرحسین', user: 'amirhossein', pass: '123456', role: 'manager', can: [...roles.manager[1]], whs: Object.keys(warehouses), on: true, owner: true },
  { id: 'u2', name: 'انباردار نمونه', user: 'anbar', pass: '123456', role: 'keeper', can: [...roles.keeper[1]], whs: ['main', 'two'], on: true },
  { id: 'u3', name: 'فروشنده نمونه', user: 'forosh', pass: '123456', role: 'seller', can: [...roles.seller[1]], whs: Object.keys(warehouses), on: true },
];
const BY = { in: 'امیرحسین', out: 'فروشنده نمونه', open: 'امیرحسین' };

const bagPrice = p => p.packs.find(k => k.g === BAG).perKg;
const buyPrice = p => Math.round(bagPrice(p) * .84 / 100) * 100;
export const WHOLESALE = 500_000;
/** Suggested price per kilo of a sale line, using the store's price steps. 0 when no price was set yet. */
export function sellPrice(p, size, g) {
  const pack = p.packs.find(k => k.g === size), bag = [...p.packs].sort((a, b) => b.g - a.g).find(k => k.g >= 20_000 && k.perKg);
  if (pack && size < 20_000) return pack.perKg ?? 0;
  if (g >= WHOLESALE && p.wholesale) return p.wholesale;
  return pack?.perKg ?? (g >= (bag?.g ?? Infinity) ? bag.perKg : p.loose.perKg) ?? 0;
}

export function seed(now = Date.now()) {
  const products = starter();
  let s = 20261223;
  const rnd = () => ((s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0) >>> 0) / 2 ** 32;
  const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const any = list => list[int(0, list.length - 1)];
  const DAY = 86_400_000;
  // Working hours in Tehran (UTC+3:30, no daylight saving).
  const midnight = Math.floor((now + 12_600_000) / DAY) * DAY - 12_600_000;
  const docs = [], stock = {}, last = { in: 500, out: 1400, move: 70, pack: 30, open: 0, back: 10, fix: 20 };
  const put = doc => { if (doc.at > now || !apply(stock, doc)) return false; docs.push({ id: `${doc.type}-${++last[doc.type]}`, no: last[doc.type], ...doc }); return true; };

  const from = s => ({ supplier: s.id, party: s.name }), to = c => ({ customer: c.id, party: c.name }), walkIn = buyers.at(-1);
  /** A load of bags on the scale: each one is a little more or less than 50 kg. */
  const load = n => unit(BAG, n, n * BAG + Math.round(n * int(-6, 4) / 10) * 1000);
  /** `n` bags out of a warehouse at its average weight, or none if they are not there. */
  const bagsFrom = (wh, slug, n) => { const u = cellOf(stock, wh, slug).units.find(x => x.size === BAG); return u && u.n > n ? unit(BAG, n, weightOf(u, n)) : null; };
  const smallPacks = p => p.packs.filter(k => k.g < BAG);
  for (const [wh, k] of [['main', 1], ['two', .45], ['shop', .1]]) {
    put({ type: 'open', wh, at: midnight - 46 * DAY, lines: products.map(p => ({ slug: p.slug, cost: buyPrice(p) + 700, loose: int(30, 90) * 1000,
      units: [load(Math.round(int(150, 330) * k)), ...smallPacks(p).map(x => unit(x.g, Math.round((wh === 'shop' ? 1 : .5) * int(80, 160))))] })) });
  }

  for (let d = 45; d >= 0; d--) {
    const day = midnight - d * DAY, friday = new Date(day + DAY / 2).getUTCDay() === 5;
    if (friday) continue;
    let t = day + 8.5 * 3_600_000;
    const next = () => t += int(25, 95) * 60_000;
    if (int(0, 2) === 0 || d === 0 || d === 6) {
      const lines = products.filter(() => rnd() < .28).slice(0, 3);
      if (!lines.length) lines.push(any(products));
      put({ type: 'in', wh: rnd() < .7 ? 'main' : 'two', at: d ? next() : Math.min(next(), now - 5 * 60_000), ...from(any(sellers)), theirNo: String(int(1000, 9999)), freight: int(6, 16) * 500_000, unload: int(2, 8) * 250_000,
        lines: lines.map(p => {
          const n = int(2, 8) * 10, units = [load(n)], perKg = buyPrice(p) + int(-4, 4) * 100;
          return { slug: p.slug, size: BAG, n, per: 'kg', price: perKg, units, loose: 0, g: gramsOf(units), perKg, total: cost(gramsOf(units), perKg) };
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
        // Bags sold by count are weighed, and never weigh exactly their average.
        if (kind === 'bag' && !got.short) { got.units[0].g += int(-2, 2) * line.n * 100; got.ordered = got.units[0].g; }
        return { slug: p.slug, ...line, units: got.units, loose: got.loose, opened: got.opened, short: got.short, g: got.ordered, perKg, total: cost(got.ordered, perKg) };
      });
      if (lines.some(l => l.short)) continue;
      const kg = lines.reduce((a, l) => a + l.g, 0) / 1000;
      put({ type: 'out', wh, at: next(), ...to(big ? any(buyers.slice(0, -1)) : rnd() < .5 ? walkIn : any(buyers)), source: big ? any(['phone', 'phone', 'site']) : wh === 'main' ? 'site' : 'shop',
        freight: big ? Math.ceil(kg * 1.5 / 10) * 10_000 : 0, off: 0, lines: lines.map(({ short, ...l }) => l) });
    }
    if (d % 6 === 1) {
      const p = any(products), u = bagsFrom('main', p.slug, int(8, 20));
      if (u) put({ type: 'move', wh: 'main', to: d % 12 === 1 ? 'shop' : 'two', at: next(), received: d > 1 ? t + 5 * 3_600_000 : null, lines: [{ slug: p.slug, units: [u], loose: 0 }] });
    }
    if (d % 9 === 4) {
      const sale = docs.findLast(x => x.type === 'out' && x.lines.some(l => l.size && l.size < BAG && l.n > 1));
      if (sale) {
        const i = sale.lines.findIndex(l => l.size && l.size < BAG && l.n > 1), l = sale.lines[i], bad = int(0, 1);
        put({ type: 'back', dir: 'in', ref: sale.id, wh: sale.wh, at: next(), customer: sale.customer, party: sale.party, note: bad ? 'بسته پاره' : 'اشتباه در سفارش',
          lines: [{ slug: l.slug, line: i, units: bad ? [] : [unit(l.size, 1)], loose: 0, bad: bad ? [unit(l.size, 1)] : [], badLoose: 0, perKg: l.perKg, total: Math.round(cost(l.size, l.perKg) * paidShare(sale)) }] });
      }
      const buy = docs.findLast(x => x.type === 'in'), n = int(1, 3);
      const u = buy && bagsFrom(buy.wh, buy.lines[0].slug, n);
      if (u) { const l = buy.lines[0]; put({ type: 'back', dir: 'out', ref: buy.id, wh: buy.wh, at: next(), supplier: buy.supplier, party: buy.party, note: 'رطوبت بار', lines: [{ slug: l.slug, line: 0, units: [u], loose: 0, perKg: l.perKg, total: cost(u.g, l.perKg) }] }); }
    }
    if (d % 8 === 3) {
      const p = any(products), wh = any(['main', 'two', 'shop']), up = rnd() < .4, u = bagsFrom(wh, p.slug, 1);
      if (up || u) put({ type: 'fix', wh, at: next(), reason: up ? 'count' : 'waste', note: up ? 'انبارگردانی' : 'کیسه پاره', lines: [{ slug: p.slug, units: up ? [] : [unit(BAG, -1, -u.g)], loose: up ? int(5, 30) * 100 : 0 }] });
    }
    if (d % 5 === 2) {
      const p = any(products), size = smallPacks(p).at(-1).g, waste = int(2, 9) * 100, u = bagsFrom('shop', p.slug, 1), n = u && Math.floor((u.g - waste) / size);
      if (u) put({ type: 'pack', wh: 'shop', at: next(), lines: [{ slug: p.slug, units: [u], loose: 0, made: [unit(size, n)], madeLoose: u.g - waste - n * size, waste }] });
    }
  }
  // Orders on their way, one kept too long, one cancelled, and two open carts.
  const orders = [], carts = [], HOUR = 3_600_000;
  const cellFor = slug => freeCell(stock, allHeld(orders, carts, now), 'main', slug);
  const fill = wanted => { const got = pickAll(wanted, cellFor); return wanted.map((l, i) => { const { ordered, short, ...x } = got[i], p = products.find(p => p.slug === l.slug), perKg = sellPrice(p, l.size, ordered); return { ...l, ...x, g: ordered, perKg, total: cost(ordered, perKg) }; }); };
  const order = (status, source, hours, who, wanted, more = {}) => { const no = ++last.out; orders.push({ id: `out-${no}`, no, type: 'out', status, source, wh: 'main', at: now - hours * HOUR, ...to(buyers[who]), freight: 0, off: 0, note: '', lines: fill(wanted), ...more }); };
  const [white, red, yellow, budgie, canary, pigeon, chick, layer] = products.map(p => p.slug);
  order('wait', 'phone', 29, 4, [{ slug: layer, size: BAG, n: 6 }]);
  order('cancelled', 'phone', 21, 2, [{ slug: pigeon, size: LOOSE, g: 120_000 }], { cancelledAt: now - 18 * HOUR });
  order('queue', 'site', 5, 1, [{ slug: budgie, size: 1_000, n: 12 }, { slug: canary, size: 500, n: 10 }], { address: 'نشانی نمونه' });
  order('queue', 'phone', 3.2, 0, [{ slug: white, size: LOOSE, g: 1_000_000 }], { freight: 1_500_000 });
  order('wait', 'phone', 1.5, 5, [{ slug: red, size: BAG, n: 3 }]);
  order('queue', 'site', .4, 3, [{ slug: yellow, size: 200, n: 20 }, siteLine({ slug: chick, size: BAG, n: 2 })], { address: 'نشانی نمونه' });
  carts.push({ id: 'cart-1', wh: 'main', until: now + CART_MS * .75, lines: fill([{ slug: white, size: 1_000, n: 5 }, { slug: canary, size: 200, n: 8 }]) });
  carts.push({ id: 'cart-2', wh: 'main', until: now + CART_MS * .4, lines: fill([siteLine({ slug: red, size: BAG, n: 2 })]) });
  // The other varieties: opening stock in one or two warehouses, some of them sold out.
  const more = varieties(products);
  docs.unshift(...Object.keys(warehouses).map((wh, w) => ({ id: `open-${++last.open}`, no: last.open, type: 'open', wh, at: docs[0].at, lines: more.filter((_, i) => i % 9 && (i + w) % 3).map((p, i) => ({ slug: p.slug, cost: buyPrice(p) + 700, loose: (i % 5) * 9000, units: [unit(BAG, 2 + (i * 5) % 14, (2 + (i * 5) % 14) * BAG + (i % 5 - 3) * 1000), ...smallPacks(p).map((k, j) => unit(k.g, 10 + (i * 3 + j * 11) % 50))] })) })));
  products.push(...more);
  // Minimum stock of some products, so the shortage warning has something to show.
  products.forEach((p, i) => { if (i < 10) p.min = i ? 5_000_000 : 15_000_000; else if (i % 40 === 12) p.min = 500_000; });
  for (const d of [...docs, ...orders]) d.by = d.source === 'site' ? 'سایت' : BY[d.type] ?? 'انباردار نمونه';
  return { ...lists(), users: sampleUsers(), docs, last, products, orders, carts, suppliers: sellers.map(x => ({ ...x })), customers: buyers.map(x => ({ ...x })), drafts: [] };
}
