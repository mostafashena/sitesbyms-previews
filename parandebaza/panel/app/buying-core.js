// Rules for buying: what goods really cost, returns and corrections of a purchase, and margins. No DOM in here.
//
//  - A purchase line is priced per kilo of real weight, or per bag. Per bag, the bill is count x price even if a bag is light.
//  - Freight and unloading are spread evenly over the kilos of the purchase.
//  - The cost price of a product is one weighted average per kilo. Only purchases and their corrections change it;
//    sales, returns, transfers and waste move weight at the current average.
//  - A confirmed purchase is never edited. A return ('back') or a correction ('fix') is a document of its own with `ref` to it.
import { gramsOf, docGrams, docTotal, goodsTotal, unitsIn, cost } from './core.js';

export const extras = d => (d.freight || 0) + (d.unload || 0);
/** Freight and unloading for each kilo of a purchase. */
export const extraPerKg = d => { const g = docGrams(d); return g ? extras(d) / g * 1000 : 0; };

/** Works out a purchase line from what was typed: { size, n | g, odd, per: 'kg' | 'unit', price }. Null when a number is missing or wrong. */
export function buyLine({ size, n, g, odd = [], per, price }) {
  const whole = x => Number.isInteger(x) && x > 0;
  if (size ? !whole(n) || !odd.every(o => whole(o.n) && whole(o.w)) : !whole(g)) return null;
  const units = size ? unitsIn(size, n, odd) : [], loose = size ? 0 : g;
  if (!units) return null;
  const real = gramsOf(units, loose), priced = price > 0;
  const total = !priced ? 0 : per === 'unit' && size ? Math.round(n * price) : cost(real, price);
  return { units, loose, g: real, total, perKg: priced ? total / real * 1000 : 0 };
}

/** Average cost per kilo of every product after all documents: { slug: { g, perKg } }, with g counting goods on the road. */
export function costs(docs) {
  const all = {};
  const at = slug => all[slug] ??= { g: 0, perKg: 0 };
  const mix = (c, g, perKg) => { if (g > 0) { c.perKg = (Math.max(0, c.g) * c.perKg + g * perKg) / (Math.max(0, c.g) + g); c.g += g; } };
  for (const d of docs) {
    const extra = d.type === 'in' ? extraPerKg(d) : 0;
    for (const l of d.lines) {
      const c = at(l.slug), g = gramsOf(l.units, l.loose);
      switch (d.type) {
        case 'open': mix(c, g, l.cost ?? 0); break;
        case 'in': mix(c, g, l.perKg + extra); break;
        case 'out': c.g -= g; break;
        case 'back': c.g += d.dir === 'out' ? -g : g; break;
        case 'pack': c.g += gramsOf(l.made, l.madeLoose ?? 0) - g; break;
        case 'fix': {
          const gone = gramsOf(l.gone ?? [], l.goneLoose ?? 0);
          // A wrong price is put right only for the kilos that are still here.
          if (l.priceBy && c.g > 0) c.perKg = Math.max(0, c.perKg + l.priceBy * Math.min(1, l.priceOn / c.g));
          if (l.at) mix(c, g, l.at); else c.g += g;
          c.g -= gone; break;
        }
      }
    }
  }
  return all;
}

/** Average cost after a purchase that is still being typed. `lines` hold { slug, g, perKg }. */
export function costAfter(now, lines, extra, slug) {
  let { g, perKg } = now[slug] ?? { g: 0, perKg: 0 }; g = Math.max(0, g);
  for (const l of lines) if (l.slug === slug && l.g) { perKg = (g * perKg + l.g * (l.perKg + extra)) / (g + l.g); g += l.g; }
  return perKg;
}

/** Profit as a share of the cost price. Null when either is unknown. */
export const margin = (sell, perKg) => sell > 0 && perKg > 0 ? (sell - perKg) / perKg : null;

/**
 * A selling price after a change by percent, or by toman per kilo. `old` is the price as shown: per pack of `g` grams, or per kilo when g is 0.
 * `by` is negative for a decrease; the result is rounded to `round` toman.
 */
export function changedPrice(old, { g, by, unit, round = 1 }) {
  const now = unit === 'pct' ? old * (100 + by) / 100 : old + (g ? by * g / 1000 : by);
  return Math.round(Math.round(now * 1000) / 1000 / round) * round;
}

export const linked = (docs, id) => docs.filter(d => d.ref === id);

/** What is left of each line of a purchase or a sale after its returns and corrections: [{ units, loose, perKg }]. */
export function standing(docs, d) {
  const lines = d.lines.map(l => ({ slug: l.slug, size: l.size, units: l.units.map(u => ({ ...u })), loose: l.loose, perKg: l.perKg }));
  const move = (line, units, loose, sign) => {
    for (const u of units ?? []) { const hit = line.units.find(x => x.size === u.size && x.w === u.w); if (hit) hit.n += sign * u.n; else line.units.push({ ...u, n: sign * u.n }); }
    line.loose += sign * (loose ?? 0);
  };
  for (const x of linked(docs, d.id)) for (const l of x.lines) {
    const line = lines[l.line];
    if (x.type === 'back') { move(line, l.units, l.loose, -1); move(line, l.bad, l.badLoose, -1); }
    else { move(line, l.units, l.loose, 1); move(line, l.gone, l.goneLoose, -1); line.perKg += l.priceBy ?? 0; }
  }
  return lines;
}

/** Bill of a purchase or a sale after returns and corrections. */
export const netTotal = (docs, d) => docTotal(d) + linked(docs, d.id).reduce((s, x) => s + (x.type === 'back' ? -1 : 1) * goodsTotal(x), 0);

/**
 * A correction line: what the purchase line should have been. `right` is { units: [{size, w, n}], loose, perKg }.
 * Null when nothing changes.
 */
export function fixLine(index, was, right, extra) {
  const units = [], gone = [], groups = new Map();
  for (const u of right.units) { const k = `${u.size}:${u.w}`; groups.set(k, { ...u, n: u.n + (groups.get(k)?.n ?? 0) }); }
  for (const u of groups.values()) {
    const n = u.n - (was.units.find(x => x.size === u.size && x.w === u.w)?.n ?? 0);
    if (n) (n > 0 ? units : gone).push({ size: u.size, w: u.w, n: Math.abs(n) });
  }
  const more = right.loose - was.loose, priceBy = right.perKg - was.perKg;
  if (!units.length && !gone.length && !more && Math.abs(priceBy) < .5) return null;
  const before = gramsOf(was.units, was.loose), after = gramsOf(right.units, right.loose);
  return { slug: was.slug, line: index, units, loose: Math.max(0, more), gone, goneLoose: Math.max(0, -more), at: right.perKg + extra, priceBy, priceOn: before,
    total: cost(after, right.perKg) - cost(before, was.perKg) };
}

/** Last confirmed purchase line of a product, from one supplier or from anyone. */
export function lastBuy(docs, slug, supplier = null) {
  for (let i = docs.length - 1; i >= 0; i--) {
    const d = docs[i]; if (d.type !== 'in' || (supplier && d.supplier !== supplier)) continue;
    const l = d.lines.find(x => x.slug === slug); if (l) return { d, l };
  }
  return null;
}

