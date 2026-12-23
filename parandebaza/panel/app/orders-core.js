// Rules for selling. No DOM in here.
//
//  cart  -> 15 minutes in a shopper's cart: "temporary" stock
//  wait  -> kept for a customer who has not made up their mind: "outgoing" stock, with a reminder after 24 hours
//  queue -> firm (paid on the site, or confirmed by phone), waiting to be prepared and sent: "outgoing" stock
//  sent  -> leaves the list of orders and becomes a stock document ('out') with the same number
//  cancelled -> its goods are available again
import { gramsOf, pick, unit, weightOf, plausible, isBag, LOOSE } from './core.js';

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

/** Weight of a line as it was ordered; for bags by count, what is written on them. */
export const orderedGrams = l => l.size ? l.size * l.n : l.g;
/** Bags sold by count: they are charged for what they weigh, which is only known once they are on the scale. */
export const byCount = l => isBag(l.size);
/** A bag bought on the site is paid for in advance, so its written weight is owed in full: it becomes an order by weight. */
export const siteLine = ({ slug, size, n }) => isBag(size) ? { slug, size: LOOSE, g: size * n, asked: { size, n } } : { slug, size, n };

/** Picks goods for every line, so two lines of one product never count the same bag twice. `cellFor(slug)` gives what is free. */
export function pickAll(lines, cellFor) {
  const cells = {};
  return lines.map(l => pick(cells[l.slug] ??= cellFor(l.slug), l.size ? { size: l.size, n: l.n } : { size: LOOSE, g: l.g }));
}

/**
 * What really leaves for one line. `cell` holds what is free and is changed. `bags` are { [size]: count } and `g` is what they weigh together.
 * Gives { units, loose, opened, g, bad }. For an order by weight `loose` completes it: positive is added from loose stock (opening bags if
 * there is too little), negative is taken off the bags and put back. `bad`: number, empty (not weighed yet), odd (cannot be right), many, stock.
 */
export function ship(cell, line, { bags = {}, g = 0 } = {}) {
  const none = bad => ({ units: [], loose: 0, opened: [], g: 0, bad });
  if (line.size && !byCount(line)) { const { units, short } = pick(cell, line); return short ? none('stock') : { units, loose: 0, opened: [], g: gramsOf(units), bad: '' }; }
  const want = Object.entries(byCount(line) ? { [line.size]: line.n } : bags).map(([s, n]) => [Number(s), n]).filter(([, n]) => n !== 0);
  if (want.some(([, n]) => !Number.isInteger(n) || n < 0) || !(g >= 0)) return none('number');
  const from = want.map(([size, n]) => [cell.units.find(u => u.size === size), n]);
  if (from.some(([u, n]) => !u || u.n < n)) return none('stock');
  if (want.length && !g) return none('empty');
  // One weighing covers every size, so it is shared out by what each size should weigh.
  const guess = from.map(([u, n]) => weightOf(u, n)), all = guess.reduce((a, b) => a + b, 0), units = [];
  let rest = g;
  from.forEach(([u, n], i) => { const w = i === from.length - 1 ? rest : Math.round(g * guess[i] / all); rest -= w; units.push(unit(u.size, n, w)); });
  if (units.some(u => !plausible(u.size, u.n, u.g))) return none('odd');
  from.forEach(([u, n], i) => { u.n -= n; u.g -= units[i].g; });
  if (byCount(line)) return { units, loose: 0, opened: [], g, bad: '' };
  const loose = line.g - (want.length ? g : 0), opened = [];
  if (loose < 0 && -loose >= Math.min(...want.map(([size]) => size)) * .8) return none('many');
  while (cell.loose < loose) {
    const u = cell.units.find(x => x.n > 0 && isBag(x.size)); if (!u) return none('stock');
    const w = weightOf(u, 1), same = opened.find(x => x.size === u.size);
    u.n--; u.g -= w; cell.loose += w;
    if (same) { same.n++; same.g += w; } else opened.push(unit(u.size, 1, w));
  }
  cell.loose -= loose;
  return { units, loose, opened, g: line.g, bad: '' };
}

/** Share of the listed price that was really paid, after the discount on the whole invoice. */
export const paidShare = d => { const goods = d.lines.reduce((s, l) => s + l.total, 0); return goods ? Math.max(0, goods - (d.off || 0)) / goods : 1; };
