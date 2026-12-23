// Stock rules of the panel. No DOM in here, so the same file can run on a server.
//
//  - Weights are whole grams and money is whole toman.
//  - Stock is never typed in. It is the result of replaying documents in the order they were recorded:
//    open (first stock), in (purchase), out (sale), move (transfer) and pack (repacking).
//  - Every bag or pack is counted and also carries its real weight. A bag that was declared 50 kg but
//    weighs 49 sits in its own group.
//  - An ordered weight is charged and delivered in full. Bags are picked oldest first and the gap is
//    filled from loose stock; if loose stock runs out, a bag is opened.
//  - Goods in transit belong to no warehouse until the receiver confirms them.

export const BAG_FROM = 20_000; // units of this declared weight or more are bags, smaller ones are packs
export const LOOSE = 0;         // `size` of a line sold or bought by weight

/** A group of equal units: declared size, real weight, count. */
export const unit = (size, w, n) => ({ size, w, n });
export const gramsOf = (units, loose = 0) => units.reduce((s, u) => s + u.w * u.n, loose);
export const countOf = units => units.reduce((s, u) => s + u.n, 0);
export const cost = (g, perKg) => Math.round(g * perKg / 1000);

export const emptyCell = () => ({ units: [], loose: 0 });
const copyCell = c => ({ units: c.units.map(u => ({ ...u })), loose: c.loose });

function add(cell, units, loose = 0) {
  for (const u of units) {
    if (!u.n) continue;
    const hit = cell.units.find(x => x.size === u.size && x.w === u.w);
    if (hit) hit.n += u.n; else cell.units.push({ ...u });
  }
  cell.loose += loose;
}

/** Takes exact units out of a cell. False if they are not there; the cell is then unchanged. */
function take(cell, units, loose = 0) {
  if (cell.loose < loose) return false;
  const hits = units.filter(u => u.n).map(u => [cell.units.find(x => x.size === u.size && x.w === u.w), u.n]);
  if (hits.some(([h, n]) => !h || h.n < n)) return false;
  for (const [h, n] of hits) h.n -= n;
  cell.units = cell.units.filter(u => u.n);
  cell.loose -= loose;
  return true;
}

/** Applies one document to `stock` ({ warehouse: { slug: cell } }). False if the stock does not allow it. */
export function apply(stock, doc) {
  const cell = (wh, slug) => (stock[wh] ??= {})[slug] ??= emptyCell();
  if (doc.void) return true;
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
export const onRoad = docs => docs.filter(d => d.type === 'move' && !d.received && !d.void);

/**
 * Chooses what leaves the warehouse for one sale line. `line` is { size, n } for whole units or
 * { size: LOOSE, g } for an order by weight. `cell` is changed, so later lines cannot count the same bag twice.
 */
export function pick(cell, line) {
  const ordered = line.size ? line.size * line.n : line.g;
  const units = [], opened = [];
  let left = ordered;
  const pull = (list, u, n) => {
    const hit = list.find(x => x.size === u.size && x.w === u.w);
    if (hit) hit.n += n; else list.push(unit(u.size, u.w, n));
    u.n -= n;
  };
  if (line.size && line.size < BAG_FROM) {
    // Small packs leave as whole packs of that size.
    let n = line.n;
    for (const u of cell.units) {
      if (u.size !== line.size || !n) continue;
      const k = Math.min(n, u.n);
      if (k) { pull(units, u, k); n -= k; left -= k * u.w; }
    }
    cell.units = cell.units.filter(u => u.n);
    return { units, loose: 0, opened, ordered, short: n * line.size };
  }
  const bags = cell.units.filter(u => u.size >= BAG_FROM);
  // Asked for bags of one size: those first, then the others.
  if (line.size) bags.sort((a, b) => (b.size === line.size) - (a.size === line.size));
  for (const u of bags) {
    const k = Math.min(u.n, Math.floor(left / u.w));
    if (k > 0) { pull(units, u, k); left -= k * u.w; }
  }
  while (cell.loose < left) {
    const u = bags.find(b => b.n > 0);
    if (!u) break;
    pull(opened, u, 1);
    cell.loose += u.w;
  }
  const loose = Math.min(left, cell.loose);
  cell.loose -= loose;
  cell.units = cell.units.filter(u => u.n);
  return { units, loose, opened, ordered, short: left - loose };
}

/** Units of a purchase line: `n` of the declared size, of which `odd` ([{ w, n }]) weigh something else. */
export function unitsIn(size, n, odd = []) {
  const others = odd.filter(o => o.n > 0 && o.w > 0 && o.w !== size);
  const rest = n - countOf(others);
  if (rest < 0) return null;
  return [...(rest ? [unit(size, size, rest)] : []), ...others.map(o => unit(size, o.w, o.n))];
}

/** Grams a document line puts in (+) or takes out (-) of `wh`. */
export function lineMove(doc, l, wh) {
  if (doc.void) return 0;
  const g = gramsOf(l.units, l.loose);
  switch (doc.type) {
    case 'open': case 'in': return doc.wh === wh ? g : 0;
    case 'out': return doc.wh === wh ? -g : 0;
    case 'move': return doc.wh === wh ? -g : doc.to === wh && doc.received ? g : 0;
    case 'pack': return doc.wh === wh ? gramsOf(l.made, l.madeLoose ?? 0) - g : 0;
  }
  return 0;
}

export const docGrams = d => d.lines.reduce((s, l) => s + gramsOf(l.units, l.loose), 0);
export const goodsTotal = d => d.lines.reduce((s, l) => s + (l.total ?? 0), 0);
export const docTotal = d => goodsTotal(d) + (d.freight ?? 0) - (d.off ?? 0);

/** True if the books still work without this document, so it can be cancelled. */
export const canVoid = (docs, id) => replay(docs.map(d => d.id === id ? { ...d, void: true } : d)) !== null;
