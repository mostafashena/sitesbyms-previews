// What a product is, and the rules for changing one. No DOM in here.
//
//  - Each variety or grade is a product of its own: { slug, code, name, kind, birds, text, active, site, gallery, packs, loose }.
//  - `gallery` is a list of image references; the first one is the cover.
//  - `packs` are the sizes it is counted in: { g, code, photo, on, site }. The declared weight tells them apart.
//  - `loose` is always there, because opening a bag makes loose stock. It is sold in person and by phone, never on the site.
//  - A product starts with no stock. Stock only comes from documents.
import { gramsOf, cellOf, unit, LOOSE } from './core.js';

export const MAX_PACK = 1_000_000; // one tonne; anything heavier is a typing slip

const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

export const usedSizes = (docs, slug) => new Set(docs.flatMap(d => d.lines).filter(l => l.slug === slug)
  .flatMap(l => [...l.units, ...(l.made ?? []), ...(l.gone ?? []), ...(l.opened ?? []), ...(l.bad ?? [])].map(u => u.size)));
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
const put = (to, u) => { to.n += u.n; to.g += u.n * u.w; };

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
    const c = cellOf(stock, wh, slug);
    for (const u of c.units) put(row(u.size).free, u);
    row(LOOSE).free.g += c.loose;
  }
  for (const h of held) {
    if (h.slug !== slug || !whs.includes(h.wh)) continue;
    for (const u of h.units) { put(row(u.size)[h.kind], u); put(row(u.size).free, { ...u, n: -u.n }); }
    row(LOOSE)[h.kind].g += h.loose; row(LOOSE).free.g -= h.loose;
  }
  const total = { free: 0, temp: 0, out: 0 };
  for (const r of rows.values()) for (const k in total) total[k] += r[k].g;
  return { rows, total };
}

/** What may be sold or moved from one warehouse: its stock without held and sold goods. Null if more is held than there is. */
export function freeCell(stock, held, wh, slug) {
  const c = cellOf(stock, wh, slug), free = { units: c.units.map(u => unit(u.size, u.w, u.n)), loose: c.loose };
  for (const h of held) {
    if (h.slug !== slug || h.wh !== wh) continue;
    for (const u of h.units) { const hit = free.units.find(x => x.size === u.size && x.w === u.w); if (!hit || hit.n < u.n) return null; hit.n -= u.n; }
    if (free.loose < h.loose) return null;
    free.loose -= h.loose;
  }
  free.units = free.units.filter(u => u.n);
  return free;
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
      const g = gramsOf(l.units, l.loose), gone = gramsOf(l.gone ?? [], l.goneLoose ?? 0);
      const change = { open: g, in: g, out: -g, back: d.dir === 'out' ? -g : g, fix: g - gone, pack: gramsOf(l.made ?? [], l.madeLoose ?? 0) - g, move: !wh ? 0 : d.to === wh ? g : -g }[d.type];
      left += change;
      out.push({ d, l, change, left });
    }
  }
  return out;
}
