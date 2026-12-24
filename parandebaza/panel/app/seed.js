// Invented sample data: warehouses, names, prices and 45 days of documents ending today.
// Everything goes through the same rules as real entries, so all pages agree with each other.
import { products as catalog, kinds, birds } from '../../assets/catalog.js';
import { withCodes, freeCell } from './products-core.js';
import { allHeld, CART_MS, pickAll, paidShare, siteLine } from './orders-core.js';
import { roles } from './access-core.js';
import { apply, pick, cellOf, unit, weightOf, gramsOf, isBag, cost, LOOSE } from './core.js';

export const warehouses = { main: 'انبار مرکزی', two: 'انبار شماره ۲', shop: 'انبار فروشگاه' };
const person = (side, name, i, address = '') => ({ id: `${side}${i + 1}`, name, phone: '', address });
// The ninth customer is the buyer in the shop who is on no list (WALK_IN in people.js).
const buyers = ['مرغداری مهر', 'پرنده‌فروشی سپهر', 'کبوترداری آفتاب', 'فروشگاه دان بهار', 'مرغداری سبزدشت', 'پرنده‌سرای نغمه', 'عمده‌فروشی گندمک', 'فروشگاه حیوانات نیلوفر', 'خریدار حضوری'].map((n, i) => person('c', n, i));
/** What each buyer keeps, so a poultry farm orders feed and a pigeon keeper pigeon mix. No entry: buys anything. */
const keeps = { c1: ['layer', 'broiler'], c2: ['budgie', 'cockatiel', 'myna'], c3: ['pigeon'], c5: ['layer', 'broiler'], c6: ['budgie', 'cockatiel', 'pigeon', 'myna'], c8: ['cat', 'budgie', 'cockatiel'] };
/** The goods of `list` that suit a buyer, or the whole list when none does. */
const suited = (list, buyer) => { const own = list.filter(p => p.birds.some(b => keeps[buyer.id]?.includes(b))); return own.length ? own : list; };
/** Invented suppliers for the goods without a brand; every brand gets a supplier of its own. */
const growers = [['بازرگانی دشت زر', 'مشهد'], ['کشاورزی خوشه', 'کرمانشاه'], ['بازرگانی دانه‌های البرز', 'کرج'], ['تعاونی کشتکاران', 'گرگان']];
const brands = [...new Set(catalog.map(p => p.brand).filter(Boolean))];
const sellers = [...growers.map(([n, city], i) => person('s', n, i, city)), ...brands.map((b, i) => person('s', `پخش ${b}`, growers.length + i))];
/** Mixes without a brand are made in the shop, so no supplier sells them. */
export const homeMade = p => p.kind === 'mix' && !p.brand;
// Unbranded goods are shared out among the growers in catalogue order, so each of them has something to sell.
const grown = catalog.filter(p => !p.brand && !homeMade(p));
const supplierOf = p => sellers[p.brand ? growers.length + brands.indexOf(p.brand) : Math.floor(grown.findIndex(x => x.slug === p.slug) * growers.length / grown.length)];

/** The store's picture of a pack. Only the shop's own goods have a picture of a small one. */
const packPhoto = (p, g) => `${p.slug}-${isBag(g) || p.brand ? 'bag' : 'pack'}`;
/** Gives products saved with the store's earlier pictures the new ones, with the colours that go with them. */
export function renewPhotos(products) {
  const old = /-(sack|pouch)$/;
  for (const p of products) {
    const c = catalog.find(x => x.slug === p.slug);
    if (!c || ![...p.gallery, p.loose.photo, ...p.packs.map(k => k.photo)].some(r => old.test(r))) continue;
    const fresh = r => old.test(r) ? packPhoto(p, r.endsWith('-sack') ? Infinity : 0) : r;
    p.gallery = [...new Set(p.gallery.map(fresh))]; p.loose.photo = fresh(p.loose.photo); p.tone = c.tone;
    for (const k of p.packs) k.photo = fresh(k.photo);
  }
}
/** The store's catalogue in the panel's shape. The store has no loose price, so the sample takes 10% over the bag price. Every size, loose stock and wholesale has its own price per kilo. */
const starter = () => catalog.map((p, i) => {
  const photos = p.gallery ?? ['bag', 'mac', 'bowl'].map(v => `${p.slug}-${v}`), byBag = p.perKg?.bag ?? 0;
  return withCodes({
    slug: p.slug, code: String(101 + i), name: p.name, brand: p.brand ?? '', kind: p.kind, birds: [...p.birds], text: p.text ?? '', use: p.use ?? '', contents: p.contents ?? '', tone: p.tone ?? 'green', active: true, site: true,
    gallery: [...photos], wholesale: p.perKg?.wholesale ?? 0,
    packs: p.packs.map(k => ({ g: k.g, perKg: k.perKg ?? byBag, code: '', photo: k.photo ?? (p.gallery ? photos[0] : packPhoto(p, k.g)), on: true, site: true })),
    loose: { perKg: p.loose === false ? 0 : Math.round(byBag * 1.1 / 10) * 10, code: '', photo: p.gallery ? photos[1] ?? photos[0] : `${p.slug}-mac`, on: p.loose !== false },
  });
});

/** Says which store products the sample data was made from. */
export const madeFrom = catalog.map(p => p.slug).join();
const lists = () => ({ kinds: { ...kinds }, birds: Object.fromEntries(Object.entries(birds).map(([k, b]) => [k, b.name])) });
/** Sample users. Their names say the job, so nobody is taken for a real person. */
const sampleUsers = () => [
  { id: 'u1', name: 'امیرحسین', user: 'amirhossein', pass: '123456', role: 'manager', can: [...roles.manager[1]], whs: Object.keys(warehouses), on: true, owner: true },
  { id: 'u2', name: 'انباردار نمونه', user: 'anbar', pass: '123456', role: 'keeper', can: [...roles.keeper[1]], whs: ['main', 'two'], on: true },
  { id: 'u3', name: 'فروشنده نمونه', user: 'forosh', pass: '123456', role: 'seller', can: [...roles.seller[1]], whs: Object.keys(warehouses), on: true },
];
const BY = { in: 'امیرحسین', out: 'فروشنده نمونه', open: 'امیرحسین' };

/** The full bag of a product: its largest pack from 20 kg up, or null for goods that only come in packs. */
const bagOf = p => p.packs.filter(k => isBag(k.g)).sort((a, b) => b.g - a.g)[0] ?? null;
const packsOf = p => p.packs.filter(k => !isBag(k.g));
const buyPrice = p => Math.round((bagOf(p)?.perKg ?? Math.min(...p.packs.map(k => k.perKg))) * .84 / 100) * 100;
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

  // Prices were last changed on different days of the past two weeks.
  products.forEach((p, i) => { p.pricedAt = midnight - (i * 5 % 14) * DAY + 10 * 3_600_000; if (p.pricedAt > now) p.pricedAt = midnight - 14 * 3_600_000; });

  const from = s => ({ supplier: s.id, party: s.name }), to = c => ({ customer: c.id, party: c.name }), walkIn = buyers.at(-1);
  const bagged = products.filter(bagOf), filled = bagged.filter(p => packsOf(p).length);
  /** A load of bags on the scale: each one is a little more or less than what is written on it. */
  const load = (p, n) => { const { g } = bagOf(p); return unit(g, n, n * g + Math.round(n * int(-6, 4) / 10) * 1000); };
  /** `n` bags out of a warehouse at its average weight, or none if they are not there. */
  const bagsFrom = (wh, p, n) => { const { g } = bagOf(p), u = cellOf(stock, wh, p.slug).units.find(x => x.size === g); return u && u.n > n ? unit(g, n, weightOf(u, n)) : null; };
  const bought = new Set();
  const onHand = p => Object.keys(warehouses).reduce((sum, wh) => { const c = cellOf(stock, wh, p.slug); return sum + gramsOf(c.units, c.loose); }, 0);

  // The longer the list, the less of each product, so the warehouses stay about as full.
  const share = Math.min(1, 30 / products.length);
  for (const [wh, k] of [['main', share], ['two', .4 * share], ['shop', .1 * share]]) {
    put({ type: 'open', wh, at: midnight - 46 * DAY, lines: products.map(p => ({ slug: p.slug, cost: buyPrice(p) + 700, loose: p.loose.on ? int(15, 60) * 1000 : 0,
      units: [...(bagOf(p) ? [load(p, Math.round(int(40, 110) * k) + 1)] : []), ...packsOf(p).map(x => unit(x.g, Math.round((wh === 'shop' ? 1 : .5) * int(40, 110))))] })) });
  }

  for (let d = 45; d >= 0; d--) {
    const day = midnight - d * DAY, friday = new Date(day + DAY / 2).getUTCDay() === 5;
    if (friday) continue;
    let t = day + 8.5 * 3_600_000;
    const next = () => t += int(25, 95) * 60_000;
    if (int(0, 1) === 0 || d === 0 || d === 6) {
      // What was not bought yet or is running low comes first, together with other goods of the same supplier.
      const need = products.filter(p => !homeMade(p)).sort((a, b) => bought.has(a) - bought.has(b) || onHand(a) - onHand(b)), first = need[bought.has(need[0]) ? int(0, 2) : 0], seller = supplierOf(first);
      const lines = [first, ...need.filter(p => p !== first && supplierOf(p) === seller)].slice(0, int(2, 3) + Math.floor(products.length / 25));
      if (put({ type: 'in', wh: rnd() < .7 ? 'main' : 'two', at: d ? next() : Math.min(next(), now - 5 * 60_000), ...from(seller), theirNo: String(int(1000, 9999)), freight: int(6, 16) * 500_000, unload: int(2, 8) * 250_000,
        lines: lines.map(p => {
          const bag = bagOf(p), n = bag ? int(3, 9) * 10 : int(4, 10) * 10, size = bag?.g ?? packsOf(p).at(-1).g, units = [bag ? load(p, n) : unit(size, n)], perKg = buyPrice(p) + int(-4, 4) * 100;
          return { slug: p.slug, size, n, per: 'kg', price: perKg, units, loose: 0, g: gramsOf(units), perKg, total: cost(gramsOf(units), perKg) };
        }) })) lines.forEach(p => bought.add(p));
    }
    for (let i = int(3, 7); i > 0; i--) {
      const wh = any(['main', 'main', 'main', 'two', 'shop', 'shop']), trial = structuredClone(stock);
      const big = wh !== 'shop' && rnd() < .55, used = new Set();
      const buyer = big ? any(buyers.slice(0, -1)) : rnd() < .5 ? walkIn : any(buyers), goods = suited(big ? bagged : products, buyer);
      const lines = Array.from({ length: int(1, big ? 2 : 4) }, () => any(goods)).filter(p => !used.has(p.slug) && used.add(p.slug)).map(p => {
        const bag = bagOf(p), small = packsOf(p), ways = [...(big || !small.length ? [] : ['pack', 'pack']), ...(bag ? ['bag'] : []), ...(p.loose.on ? ['weight'] : [])], kind = any(ways);
        const line = kind === 'bag' ? { size: bag.g, n: big ? int(4, 24) : int(1, 3) }
          : kind === 'pack' ? { size: any(small).g, n: int(2, 10) } : { size: LOOSE, g: big ? int(2, 10) * 100_000 : int(2, 30) * 1000 };
        const got = pick(cellOf(trial, wh, p.slug), line), perKg = sellPrice(p, line.size, got.ordered);
        // Bags sold by count are weighed, and never weigh exactly their average.
        if (kind === 'bag' && !got.short) { got.units[0].g += int(-2, 2) * line.n * 100; got.ordered = got.units[0].g; }
        return { slug: p.slug, ...line, units: got.units, loose: got.loose, opened: got.opened, short: got.short, g: got.ordered, perKg, total: cost(got.ordered, perKg) };
      });
      if (lines.some(l => l.short)) continue;
      const kg = lines.reduce((a, l) => a + l.g, 0) / 1000;
      put({ type: 'out', wh, at: next(), ...to(buyer), source: big ? any(['phone', 'phone', 'site']) : wh === 'main' ? 'site' : 'shop',
        freight: big ? Math.ceil(kg * 1.5 / 10) * 10_000 : 0, off: 0, lines: lines.map(({ short, ...l }) => l) });
    }
    if (d % 6 === 1) {
      const p = any(bagged), u = bagsFrom('main', p, int(5, 14));
      if (u) put({ type: 'move', wh: 'main', to: d % 12 === 1 ? 'shop' : 'two', at: next(), received: d > 1 ? t + 5 * 3_600_000 : null, lines: [{ slug: p.slug, units: [u], loose: 0 }] });
    }
    if (d % 9 === 4) {
      const small = l => l.size && !isBag(l.size) && l.n > 1, sale = docs.findLast(x => x.type === 'out' && x.lines.some(small));
      if (sale) {
        const i = sale.lines.findIndex(small), l = sale.lines[i], bad = int(0, 1);
        put({ type: 'back', dir: 'in', ref: sale.id, wh: sale.wh, at: next(), customer: sale.customer, party: sale.party, note: bad ? 'بسته پاره' : 'اشتباه در سفارش',
          lines: [{ slug: l.slug, line: i, units: bad ? [] : [unit(l.size, 1)], loose: 0, bad: bad ? [unit(l.size, 1)] : [], badLoose: 0, perKg: l.perKg, total: Math.round(cost(l.size, l.perKg) * paidShare(sale)) }] });
      }
      const buy = docs.findLast(x => x.type === 'in' && isBag(x.lines[0].size)), l = buy?.lines[0], u = l && bagsFrom(buy.wh, products.find(p => p.slug === l.slug), int(1, 3));
      if (u) put({ type: 'back', dir: 'out', ref: buy.id, wh: buy.wh, at: next(), supplier: buy.supplier, party: buy.party, note: 'رطوبت بار', lines: [{ slug: l.slug, line: 0, units: [u], loose: 0, perKg: l.perKg, total: cost(u.g, l.perKg) }] });
    }
    if (d % 8 === 3) {
      const p = any(bagged), wh = any(['main', 'two', 'shop']), up = p.loose.on && rnd() < .4, u = bagsFrom(wh, p, 1);
      if (up || u) put({ type: 'fix', wh, at: next(), reason: up ? 'count' : 'waste', note: up ? 'انبارگردانی' : 'کیسه پاره', lines: [{ slug: p.slug, units: up ? [] : [unit(u.size, -1, -u.g)], loose: up ? int(5, 30) * 100 : 0 }] });
    }
    if (d % 5 === 2 && filled.length) {
      const p = any(filled), size = packsOf(p).at(-1).g, waste = int(2, 9) * 100, u = bagsFrom('shop', p, 1), n = u && Math.floor((u.g - waste) / size);
      if (u) put({ type: 'pack', wh: 'shop', at: next(), lines: [{ slug: p.slug, units: [u], loose: 0, made: [unit(size, n)], madeLoose: u.g - waste - n * size, waste }] });
    }
  }
  // Orders on their way, one kept too long, one cancelled, and two open carts.
  const orders = [], carts = [], HOUR = 3_600_000;
  const cellFor = slug => freeCell(stock, allHeld(orders, carts, now), 'main', slug);
  const fill = wanted => { const got = pickAll(wanted, cellFor); return wanted.map((l, i) => { const { ordered, short, ...x } = got[i], p = products.find(p => p.slug === l.slug), perKg = sellPrice(p, l.size, ordered); return { ...l, ...x, g: ordered, perKg, total: cost(ordered, perKg) }; }); };
  const order = (status, source, hours, who, wanted, more = {}) => { const no = ++last.out; orders.push({ id: `out-${no}`, no, type: 'out', status, source, wh: 'main', at: now - hours * HOUR, ...to(buyers[who]), freight: 0, off: 0, note: '', lines: fill(wanted), ...more }); };
  // The goods with the most stock in the main warehouse, so every sample order can be delivered.
  const most = (list, size) => { const n = p => cellOf(stock, 'main', p.slug).units.find(u => u.size === size(p))?.n ?? 0; return [...list].sort((a, b) => n(b) - n(a)); };
  const taken = new Set(), best = (list, who, size) => { const p = most(suited(list.some(p => !taken.has(p)) ? list.filter(p => !taken.has(p)) : list, buyers[who]), size)[0]; taken.add(p); return p; };
  const loose = bagged.filter(p => p.loose.on), boxed = products.filter(p => packsOf(p).length);
  const bagFor = who => best(loose, who, p => bagOf(p).g), packFor = who => best(boxed, who, p => packsOf(p)[0].g);
  const bag = (p, n) => ({ slug: p.slug, size: bagOf(p).g, n }), pack = (p, n, i = 0) => ({ slug: p.slug, size: packsOf(p).at(i).g, n });
  order('wait', 'phone', 29, 4, [bag(bagFor(4), 6)]);
  order('cancelled', 'phone', 21, 2, [{ slug: bagFor(2).slug, size: LOOSE, g: 120_000 }], { cancelledAt: now - 18 * HOUR });
  order('queue', 'site', 5, 1, [pack(packFor(1), 8), pack(packFor(1), 5)], { address: 'نشانی نمونه' });
  order('queue', 'phone', 3.2, 0, [{ slug: bagFor(0).slug, size: LOOSE, g: 1_000_000 }], { freight: 1_500_000 });
  order('wait', 'phone', 1.5, 5, [bag(bagFor(5), 3)]);
  order('queue', 'site', .4, 3, [pack(packFor(3), 6), siteLine(bag(bagFor(3), 2))], { address: 'نشانی نمونه' });
  carts.push({ id: 'cart-1', wh: 'main', until: now + CART_MS * .75, lines: fill([pack(packFor(7), 5), pack(packFor(7), 4)]) });
  carts.push({ id: 'cart-2', wh: 'main', until: now + CART_MS * .4, lines: fill([siteLine(bag(bagFor(2), 2))]) });
  // Every product has a minimum. The four with the least stock are under it, so the shortage warning has something to show.
  const round = g => Math.max(1, Math.round(g / 10_000)) * 10_000;
  [...products].sort((a, b) => onHand(a) - onHand(b)).forEach((p, i) => { p.min = i < 4 ? round(onHand(p) * 1.4) : round(onHand(p) * .35); });
  for (const d of [...docs, ...orders]) d.by = d.source === 'site' ? 'سایت' : BY[d.type] ?? 'انباردار نمونه';
  return { ...lists(), madeFrom, users: sampleUsers(), docs, last, products, orders, carts, suppliers: sellers.map(x => ({ ...x })), customers: buyers.map(x => ({ ...x })), drafts: [] };
}
