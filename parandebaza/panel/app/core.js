// Stock rules of the panel. No DOM in here, so the same file can run on a server.
//
//  - Weights are whole grams and money is whole toman.
//  - Stock is never typed in. It is the result of replaying documents in the order they were recorded:
//    open (first stock), in (purchase), out (sale), move (transfer), back (return), fix (correction) and pack (repacking).
//  - Bags are counted and weighed together, never one by one: a group holds how many there are and what they really
//    weigh in all. A bag declared 50 kg may be 49 or 51, so the weight of some of them is an estimate until they are weighed.
//    Small packs weigh what is written on them.
//  - An order by weight is delivered to the gram: whole bags, then loose goods are added, or taken off and put back in loose stock.
//    An order by bags is charged for what those bags weigh.
//  - Goods in transit belong to no warehouse until the receiver confirms them.

export const BAG_FROM = 20_000; // units of this declared weight or more are bags, smaller ones are packs
export const LOOSE = 0;         // `size` of a line sold or bought by weight

/** Units of one declared size: how many, and their real weight in all. */
export const unit = (size, n, g = size * n) => ({ size, n, g });
export const gramsOf = (units, loose = 0) => units.reduce((s, u) => s + u.g, loose);
export const countOf = units => units.reduce((s, u) => s + u.n, 0);
export const isBag = size => size >= BAG_FROM;
/** Whether `n` bags of this size can weigh `g`: within a fifth of what is written on them. */
export const plausible = (size, n, g) => n > 0 && Math.abs(g / n - size) <= size * .2;
/** What `n` units out of a group probably weigh, from the average of the group. */
export function weightOf(u, n) {
  if (!isBag(u.size)) return u.size * n;
  if (n === u.n && plausible(u.size, n, u.g)) return u.g;
  return Math.round((plausible(u.size, u.n, u.g) ? u.g / u.n : u.size) * n / 100) * 100;
}
export const cost = (g, perKg) => Math.round(g * perKg / 1000);

export const emptyCell = () => ({ units: [], loose: 0 });
const copyCell = c => ({ units: c.units.map(u => ({ ...u })), loose: c.loose });

/** Adds units and loose goods; a correction may carry negative ones. False if a count would go under zero. */
function add(cell, units, loose = 0) {
  for (const u of units) {
    const hit = cell.units.find(x => x.size === u.size);
    if (hit) { hit.n += u.n; hit.g += u.g; } else cell.units.push({ ...u });
  }
  cell.loose += loose;
  // When the last bag has left, what the scales disagree on stays as a weight without bags, until a count settles it.
  cell.units = cell.units.filter(u => u.n || u.g);
  return cell.loose >= 0 && cell.units.every(u => u.n >= 0);
}

/** Takes units out of a cell. False if they are not there; the cell is then unchanged. Negative loose goods go back into loose stock. */
function take(cell, units, loose = 0) {
  if (cell.loose < loose || units.some(u => u.n && (cell.units.find(x => x.size === u.size)?.n ?? 0) < u.n)) return false;
  return add(cell, units.map(u => unit(u.size, -u.n, -u.g)), -loose);
}

/** Applies one document to `stock` ({ warehouse: { slug: cell } }). False if the stock does not allow it. */
export function apply(stock, doc) {
  const cell = (wh, slug) => (stock[wh] ??= {})[slug] ??= emptyCell();
  for (const l of doc.lines) {
    switch (doc.type) {
      case 'open': case 'in':
        add(cell(doc.wh, l.slug), l.units, l.loose); break;
      case 'out': {
        const c = cell(doc.wh, l.slug);
        // A bag that had to be opened becomes loose stock first.
        if (!take(c, l.opened ?? [])) return false;
        c.loose += gramsOf(l.opened ?? []);
        if (!take(c, l.units, l.loose)) return false;
        break;
      }
      case 'move':
        if (!take(cell(doc.wh, l.slug), l.units, l.loose)) return false;
        if (doc.received) add(cell(doc.to, l.slug), l.units, l.loose);
        break;
      case 'back': // from a customer into stock, or out of it to a supplier
        if (doc.dir !== 'out') add(cell(doc.wh, l.slug), l.units, l.loose);
        else if (!take(cell(doc.wh, l.slug), l.units, l.loose)) return false;
        break;
      case 'fix': // the differences, so they may be negative
        if (!add(cell(doc.wh, l.slug), l.units, l.loose)) return false;
        break;
      case 'pack': {
        const c = cell(doc.wh, l.slug);
        if (!take(c, l.units, l.loose)) return false;
        add(c, l.made, l.madeLoose ?? 0);
        break;
      }
    }
  }
  return true;
}

/** Stock after every document, or null if some document takes out what was not there. */
export function replay(docs) {
  const stock = {};
  return docs.every(d => apply(stock, d)) ? stock : null;
}

export const cellOf = (stock, wh, slug) => stock[wh]?.[slug] ?? emptyCell();
export function cellSum(stock, whs, slug) {
  const sum = emptyCell();
  for (const wh of whs) { const c = cellOf(stock, wh, slug); add(sum, c.units, c.loose); }
  return sum;
}
export const cellGrams = c => gramsOf(c.units, c.loose);

/** Grams on the road: sent, not yet received. */
export const onRoad = docs => docs.filter(d => d.type === 'move' && !d.received);

/**
 * Plans what leaves the warehouse for one sale line. `line` is { size, n } for bags or packs by count, or
 * { size: LOOSE, g } for an order by weight. Weights of bags are estimates. `cell` is changed, so later lines cannot count the same bag twice.
 */
export function pick(cell, line) {
  const units = [], opened = [];
  const pull = (list, u, n) => { const g = weightOf(u, n), hit = list.find(x => x.size === u.size); if (hit) { hit.n += n; hit.g += g; } else list.push(unit(u.size, n, g)); u.n -= n; u.g -= g; return g; };
  const done = (loose, short, ordered) => { cell.units = cell.units.filter(u => u.n); return { units, loose, opened, ordered, short }; };
  if (line.size) {
    const u = cell.units.find(x => x.size === line.size), n = Math.min(line.n, u?.n ?? 0), short = (line.n - n) * line.size;
    if (n) pull(units, u, n);
    return done(0, short, gramsOf(units) + short);
  }
  const bags = cell.units.filter(u => isBag(u.size));
  let left = line.g;
  // A bag that is only a little too heavy still counts: the excess is taken off and goes back to loose stock.
  for (const u of bags) { const one = weightOf(u, 1), n = Math.min(u.n, Math.floor((left + one * .15) / one)); if (n > 0) left -= pull(units, u, n); }
  while (cell.loose < left) {
    const u = bags.find(b => b.n > 0);
    if (!u) break;
    cell.loose += pull(opened, u, 1);
  }
  const loose = Math.min(left, cell.loose);
  cell.loose -= loose;
  return done(loose, left - loose, line.g);
}

export const docGrams = d => d.lines.reduce((s, l) => s + gramsOf(l.units, l.loose), 0);
export const goodsTotal = d => d.lines.reduce((s, l) => s + (l.total ?? 0), 0);
export const docTotal = d => goodsTotal(d) + (d.freight ?? 0) + (d.unload ?? 0) - (d.off ?? 0);
