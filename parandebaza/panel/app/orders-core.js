// Rules for selling. No DOM in here.
//
//  cart  -> 15 minutes in a shopper's cart: "temporary" stock
//  wait  -> kept for a customer who has not made up their mind: "outgoing" stock, with a reminder after 24 hours
//  queue -> firm (paid on the site, or confirmed by phone), waiting to be prepared and sent: "outgoing" stock
//  sent  -> leaves the list of orders and becomes a stock document ('out') with the same number
//  cancelled -> its goods are available again
import { gramsOf, pick, LOOSE, BAG_FROM } from './core.js';

export const CART_MS = 15 * 60_000, REMIND_MS = 24 * 3_600_000;
export const cartLive = (c, now) => c.until > now;
export const late = (o, now) => o.status === 'wait' && now - o.at > REMIND_MS;

/** What an order or a cart keeps aside. A bag that has to be opened is kept whole. */
export const heldBy = (o, kind) => o.lines.map(l => {
  const opened = gramsOf(l.opened ?? []);
  return { kind, wh: o.wh, slug: l.slug, units: [...l.units, ...(l.opened ?? [])], loose: Math.max(0, l.loose - opened) };
});
export const allHeld = (orders, carts, now, skip = null) => [
  ...orders.filter(o => o.status !== 'cancelled' && o.id !== skip).flatMap(o => heldBy(o, 'out')),
  ...carts.filter(c => cartLive(c, now) && c.id !== skip).flatMap(c => heldBy(c, 'temp')),
];

export const orderedGrams = l => l.size ? l.size * l.n : l.g;

/** Picks goods for every line, so two lines of one product never count the same bag twice. `cellFor(slug)` gives what is free. */
export function pickAll(lines, cellFor) {
  const cells = {};
  return lines.map(l => pick(cells[l.slug] ??= cellFor(l.slug), l.size ? { size: l.size, n: l.n } : { size: LOOSE, g: l.g }));
}

/**
 * Checks what the storekeeper chose for one line against the order. `cell` holds what is free and is changed.
 * `chosen` is { units, loose }. If more loose goods are needed than there are, bags are opened.
 * Gives { units, loose, opened, diff, bad }: diff > 0 means the parcel is still short.
 */
export function checkPick(cell, line, chosen) {
  const ordered = orderedGrams(line), units = chosen.units.filter(u => u.n), out = { units, loose: chosen.loose, opened: [], diff: ordered - gramsOf(units, chosen.loose), bad: '' };
  if (chosen.units.some(u => !Number.isInteger(u.n) || u.n < 0) || !(chosen.loose >= 0)) return { ...out, bad: 'number' };
  for (const u of units) {
    const hit = cell.units.find(x => x.size === u.size && x.w === u.w);
    if (!hit || hit.n < u.n) return { ...out, bad: 'stock' };
    hit.n -= u.n;
  }
  while (cell.loose < chosen.loose) {
    const bag = cell.units.find(u => u.n > 0 && u.size >= BAG_FROM);
    if (!bag) return { ...out, bad: 'stock' };
    bag.n--; cell.loose += bag.w;
    const same = out.opened.find(x => x.size === bag.size && x.w === bag.w);
    if (same) same.n++; else out.opened.push({ size: bag.size, w: bag.w, n: 1 });
  }
  cell.loose -= chosen.loose;
  return out;
}

/** Share of the listed price that was really paid, after the discount on the whole invoice. */
export const paidShare = d => { const goods = d.lines.reduce((s, l) => s + l.total, 0); return goods ? Math.max(0, goods - (d.off || 0)) / goods : 1; };
