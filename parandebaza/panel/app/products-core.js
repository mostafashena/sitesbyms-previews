// What a product is, and the rules for changing one. No DOM in here.
//
//  - Each variety or grade is a product of its own: { slug, code, name, brand, kind, birds, text, active, site, gallery, packs, loose }.
//  - `gallery` is a list of image references; the first one is the cover.
//  - `packs` are the sizes it is counted in: { g, code, photo, on, site }. The declared weight tells them apart.
//  - `loose` is always there, because opening a bag makes loose stock. It is sold in person and by phone, never on the site,
//    and not at all when `on` is false, as with sealed packs of another brand.
//  - `birds` are the animals it is for; most are birds.
//  - A product starts with no stock. Stock only comes from documents.
import { gramsOf, cellOf, unit, LOOSE } from './core.js';
import { plain } from '../../assets/search.js';
import { latin, packName } from '../../assets/format.js';

export const MAX_PACK = 1_000_000; // one tonne; anything heavier is a typing slip

const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

export const usedSizes = (docs, slug) => new Set(docs.flatMap(d => d.lines).filter(l => l.slug === slug)
  .flatMap(l => [...l.units, ...(l.made ?? []), ...(l.opened ?? []), ...(l.bad ?? [])].map(u => u.size)));
export const hasDocs = (docs, slug) => docs.some(d => d.lines.some(l => l.slug === slug));

/** The next free number for a product code. */
export const nextCode = list => String(Math.max(100, ...list.map(p => Number(p.code)).filter(Number.isInteger)) + 1);

/** Fills empty pack codes from the product code: 101-1, 101-2, ... Loose stock gets 101-0. */
export function withCodes(p) {
  const taken = new Set(p.packs.map(k => k.code).filter(Boolean));
  let n = 0;
  const free = () => { do n++; while (taken.has(`${p.code}-${n}`)); return `${p.code}-${n}`; };
  return { ...p, packs: [...p.packs].sort((a, b) => a.g - b.g).map(k => ({ ...k, code: k.code || free() })), loose: { ...p.loose, code: p.loose.code || `${p.code}-0` } };
}

/** What is wrong with a product, as [field, text] pairs. `old` is the saved version when editing. */
export function problems(p, list, docs, old = null) {
  const out = [], others = list.filter(x => x.slug !== p.slug);
  if (!p.name.trim()) out.push(['name', 'نام محصول را بنویسید.']);
  else if (others.some(x => same(x.name, p.name))) out.push(['name', 'محصول دیگری همین نام را دارد. نوع یا درجه را هم در نام بنویسید.']);
  if (!p.code.trim()) out.push(['code', 'کد محصول را بنویسید.']);
  else if (others.some(x => same(x.code, p.code))) out.push(['code', 'این کد برای محصول دیگری است.']);
  if (p.min !== undefined && !(p.min >= 0)) out.push(['min', 'حداقل موجودی را با عدد بنویسید.']);
  if (!p.packs.length) out.push(['packs', 'دست‌کم یک بسته‌بندی اضافه کنید.']);
  if (p.packs.some(k => !Number.isInteger(k.g) || k.g < 1 || k.g > MAX_PACK)) out.push(['packs', 'وزن هر بسته‌بندی را درست بنویسید.']);
  if (new Set(p.packs.map(k => k.g)).size < p.packs.length) out.push(['packs', 'دو بسته‌بندی وزن یکسان دارند.']);
  const codes = [...p.packs, p.loose].map(k => k.code?.trim().toLowerCase()).filter(Boolean);
  const theirs = new Set(others.flatMap(x => [...x.packs, x.loose].map(k => k.code.toLowerCase())));
  if (new Set(codes).size < codes.length || codes.some(c => theirs.has(c))) out.push(['packs', 'کد یک بسته‌بندی تکراری است.']);
  if (p.site && p.active && !p.gallery.length) out.push(['gallery', 'برای نمایش در سایت، دست‌کم یک عکس لازم است.']);
  if (p.site && p.active && p.packs.length && !p.packs.some(k => k.on && k.site)) out.push(['packs', 'برای نمایش در سایت، دست‌کم یک بسته‌بندی باید در سایت باشد.']);
  if (old) for (const g of usedSizes(docs, p.slug)) if (old.packs.some(k => k.g === g) && !p.packs.some(k => k.g === g)) { out.push(['packs', 'بسته‌بندی دارای تراکنش حذف نمی‌شود و وزنش عوض نمی‌شود. آن را غیرفعال کنید.']); break; }
  return out;
}

const none = () => ({ n: 0, g: 0 });
const put = (to, u) => { to.n += u.n; to.g += u.g; };

/**
 * The three stock figures of a product, for each size and in total:
 *   free  can be sold now
 *   temp  held in a shopper's cart for 15 minutes
 *   out   sold, still in the warehouse
 * `held` is a list of { kind: 'temp' | 'out', wh, slug, units, loose }.
 */
export function figures(stock, held, whs, slug) {
  const rows = new Map(), row = size => { if (!rows.has(size)) rows.set(size, { free: none(), temp: none(), out: none() }); return rows.get(size); };
  for (const wh of whs) {
    const kept = held.filter(h => h.slug === slug && h.wh === wh);
    const { left, over } = without(cellOf(stock, wh, slug), kept);
    for (const h of kept) { for (const u of h.units) put(row(u.size)[h.kind], u); if (h.loose) row(LOOSE)[h.kind].g += h.loose; }
    for (const u of left.units) put(row(u.size).free, u);
    if (left.loose) row(LOOSE).free.g += left.loose;
    for (const o of over) row(o.size)[o.kind].g += o.g;
  }
  const total = { free: 0, temp: 0, out: 0 };
  for (const r of rows.values()) for (const k in total) total[k] += r[k].g;
  return { rows, total };
}

/**
 * A cell without held goods. Held bags have an estimated weight: when every bag of a size is held, whatever the estimate missed
 * belongs to them (`over`) and not to the available stock. `ok` is false if more is held than there is.
 */
function without(cell, kept) {
  const left = { units: cell.units.map(u => ({ ...u })), loose: cell.loose }, last = new Map(); let ok = true;
  for (const h of kept) {
    for (const u of h.units) {
      let hit = left.units.find(x => x.size === u.size);
      if (!hit) left.units.push(hit = unit(u.size, 0));
      if (hit.n < u.n) ok = false;
      hit.n -= u.n; hit.g -= u.g; last.set(u.size, h.kind);
    }
    if (left.loose < h.loose) ok = false;
    left.loose -= h.loose;
  }
  const over = left.units.filter(u => !u.n && u.g && last.has(u.size)).map(u => ({ size: u.size, g: u.g, kind: last.get(u.size) }));
  left.units = left.units.filter(u => u.n || (u.g && !last.has(u.size)));
  return { left, over, ok };
}

/** What may be sold or moved from one warehouse: its stock without held and sold goods. Null if more is held than there is. */
export function freeCell(stock, held, wh, slug) {
  const { left, ok } = without(cellOf(stock, wh, slug), held.filter(h => h.slug === slug && h.wh === wh));
  return ok ? left : null;
}

/** The five kinds of transaction a product can have. Repacking is a correction: the goods stay, the sizes and the waste change. */
export const kindOf = d => ({ open: 'in', in: 'in', out: 'out', move: 'move', back: 'back', fix: 'fix', pack: 'fix' })[d.type];

/**
 * A product's transactions, oldest first, with the weight left after each. For one warehouse, or for all of them
 * (wh = null), where a transfer changes nothing and goods on the road still count.
 */
export function transactions(docs, slug, wh) {
  const out = []; let left = 0;
  for (const d of docs) {
    for (const l of d.lines) {
      if (l.slug !== slug || (wh && d.wh !== wh && !(d.type === 'move' && d.to === wh))) continue;
      if (wh && d.type === 'move' && d.to === wh && !d.received) continue;
      const g = gramsOf(l.units, l.loose);
      const change = { open: g, in: g, out: -g, back: d.dir === 'out' ? -g : g, fix: g, pack: gramsOf(l.made ?? [], l.madeLoose ?? 0) - g, move: !wh ? 0 : d.to === wh ? g : -g }[d.type];
      left += change;
      out.push({ d, l, change, left });
    }
  }
  return out;
}

const fold = s => plain(latin(s));
const index = new WeakMap(); // product -> searchable text; a saved product is a new object, so this never goes stale
function indexed(p) {
  if (!index.has(p)) index.set(p, { name: fold(p.name), codes: [[null, p.code], ...p.packs.map(k => [k.g, k.code]), [LOOSE, p.loose.code]].map(([g, c]) => [g, fold(c)]),
    sizes: [...p.packs.filter(k => k.on).map(k => [k.g, fold(packName(k.g)).split(' ')]), ...(p.loose.on === false ? [] : [[LOOSE, ['فله', 'وزنی']]])] });
  return index.get(p);
}
/** The brands in use, for a filter. */
export const brandsOf = products => [...new Set(products.map(p => p.brand).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fa'));
/** `brand` is '' for all goods, '-' for goods without a brand, or a brand's name. */
export const ofBrand = (p, brand) => !brand || (brand === '-' ? !p.brand : p.brand === brand);
/**
 * Products that contain every typed word in their name, code, pack size, category or birds, best match first: [{ p, size }].
 * `size` is the pack that was typed ("ارزن سفید 500", "101-2"), or null.
 */
export function searchProducts(list, text, kinds, birds) {
  const words = fold(text).split(' ').filter(Boolean);
  if (!words.length) return list.map(p => ({ p, size: null }));
  const found = [];
  list.forEach((p, i) => {
    const { name, codes, sizes } = indexed(p); let score = 0, size = null, rest = null;
    for (const w of words) {
      const code = codes.find(c => c[1] === w) ?? codes.find(c => c[1].startsWith(w)), number = /^\d/.test(w);
      const pack = sizes.find(([, t]) => t.some(x => number ? x === w : w.length > 1 && x.startsWith(w)));
      let hit = code ? code[1] === w ? 9 : 5 : name.startsWith(w) ? 4 : name.includes(` ${w}`) ? 3 : name.includes(w) ? 2 : pack ? 2 : 0;
      if (!hit) { rest ??= fold([p.brand ?? '', kinds[p.kind], ...p.birds.map(b => birds[b])].join(' ')); hit = rest.includes(w) ? 1 : 0; }
      if (!hit) return;
      if (code?.[1] === w && code[0] !== null) size = code[0]; else if (pack && number && !(code?.[1] === w)) size = pack[0]; else if (pack && pack[0] === LOOSE) size = LOOSE;
      score += hit;
    }
    if (name === words.join(' ')) score += 9; // the whole name was typed: before longer names that contain it
    found.push([score, i, p, size]);
  });
  return found.sort((a, b) => b[0] - a[0] || a[1] - b[1]).map(f => ({ p: f[2], size: f[3] }));
}

/** Products by how many invoices they are in since `from`, most first. With `customer`, that customer's own, latest first. */
export function popular(docs, { from = 0, customer = null } = {}) {
  const seen = new Map();
  for (const d of docs) if (d.type === 'out' && d.at >= from && (!customer || d.customer === customer)) for (const l of d.lines) { const n = seen.get(l.slug) ?? 0; seen.delete(l.slug); seen.set(l.slug, n + 1); }
  return customer ? [...seen.keys()].reverse() : [...seen].sort((a, b) => b[1] - a[1]).map(x => x[0]);
}

/** Active products whose available stock is under their minimum, the emptiest first: [{ p, free, min }]. */
export const shortages = (products, freeOf) => products.filter(p => p.active && p.min > 0).map(p => ({ p, free: freeOf(p.slug), min: p.min })).filter(x => x.free < x.min).sort((a, b) => a.free / a.min - b.free / b.min);
