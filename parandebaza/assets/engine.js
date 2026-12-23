// Weight, price and stock rules. No DOM in here: the same file can run on a server.
//
//  - The ordered weight is an obligation. One ton is charged and delivered as 1,000 kg.
//  - Real bags may weigh less than declared. Bags are picked oldest first and the gap is filled from loose stock.
//  - If loose stock runs out, a bag is opened and its weight moves to loose.
//  - Filling the gap costs the same per kilo as the rest of the order.
import { BAG, WHOLESALE, MIN_WEIGHT, delivery } from './catalog.js';

export const isWeightPriced = line => line.kind === 'weight' || line.pack === BAG;
export const lineGrams = line => line.kind === 'weight' ? line.g : line.pack * line.n;
export const lineKey = line => line.kind === 'weight' ? `${line.slug}:weight` : `${line.slug}:${line.pack}`;

export const tierOf = g => g >= WHOLESALE ? 'wholesale' : g >= BAG ? 'bag' : 'loose';
export const cost = (g, perKg) => Math.round(g * perKg / 1000);

export const openStock = product => ({
  bags: product.stock.bags.map(([w, n]) => [w, n]),
  loose: product.stock.loose,
  packs: { ...product.stock.packs },
});

export const stockGrams = s => s.bags.reduce((sum, [w, n]) => sum + w * n, s.loose);

/** Takes `grams` out of `stock` (which is changed) and says what the parcel is made of. */
export function allocate(stock, grams) {
  const bags = new Map();
  let left = grams;
  for (const group of stock.bags) {
    const n = Math.min(group[1], Math.floor(left / group[0]));
    if (!n) continue;
    group[1] -= n;
    left -= n * group[0];
    bags.set(group[0], (bags.get(group[0]) ?? 0) + n);
  }
  let opened = 0;
  while (stock.loose < left) {
    const group = stock.bags.find(([, n]) => n > 0);
    if (!group) break;
    group[1]--; opened++;
    stock.loose += group[0];
  }
  const loose = Math.min(left, stock.loose);
  stock.loose -= loose;
  return { bags: [...bags].map(([w, n]) => ({ w, n })), loose, opened, short: left - loose };
}

function allocatePacks(stock, size, n) {
  const got = Math.min(n, stock.packs[size] ?? 0);
  stock.packs[size] = (stock.packs[size] ?? 0) - got;
  return { bags: [], loose: 0, opened: 0, packs: { w: size, n: got }, short: (n - got) * size };
}

/** Stock of one product after `taken` lines (other shoppers' holds and paid orders) are removed. */
export function stockAfter(product, taken = []) {
  const stock = openStock(product);
  for (const l of taken) {
    if (l.slug !== product.slug) continue;
    if (isWeightPriced(l)) allocate(stock, lineGrams(l)); else allocatePacks(stock, l.pack, l.n);
  }
  return stock;
}

/** Prices a whole cart and reserves stock line by line, so two lines never count the same bag twice. */
export function quoteCart(lines, catalog, taken = []) {
  const stocks = {}, weights = {};
  for (const l of lines) if (isWeightPriced(l)) weights[l.slug] = (weights[l.slug] ?? 0) + lineGrams(l);
  const out = lines.map(line => {
    const product = catalog[line.slug];
    const stock = stocks[line.slug] ??= stockAfter(product, taken);
    const grams = lineGrams(line);
    const byWeight = isWeightPriced(line);
    const tier = byWeight ? tierOf(weights[line.slug]) : 'pack';
    const perKg = byWeight ? product.perKg[tier] : product.packs.find(k => k.g === line.pack).perKg;
    const load = byWeight ? allocate(stock, grams) : allocatePacks(stock, line.pack, line.n);
    return { line, key: lineKey(line), product, grams, tier, perKg, total: cost(grams, perKg), load };
  });
  return {
    lines: out,
    grams: out.reduce((s, l) => s + l.grams, 0),
    total: out.reduce((s, l) => s + l.total, 0),
    ok: out.length > 0 && out.every(l => l.load.short === 0),
  };
}

/** Delivery price for a whole order, rounded up to a thousand toman, or null when it is not known in advance. */
export function shipCost(way, grams) {
  const { varies, base, free, perKg } = delivery[way];
  if (varies) return null;
  return Math.ceil((base + Math.max(0, grams / 1000 - free) * perKg) / 1000) * 1000;
}

/** Says when going up to the next price step costs no more than the current order. */
export function betterStep(product, grams) {
  for (const [at, tier] of [[BAG, 'bag'], [WHOLESALE, 'wholesale']]) {
    if (grams >= at) continue;
    const now = cost(grams, product.perKg[tierOf(grams)]), then = cost(at, product.perKg[tier]);
    return then <= now ? { grams: at, total: then, saves: now - then } : null;
  }
  return null;
}

export function addLine(lines, line) {
  const key = lineKey(line), hit = lines.find(l => lineKey(l) === key);
  if (!hit) return [...lines, line];
  return lines.map(l => l !== hit ? l : l.kind === 'weight' ? { ...l, g: l.g + line.g } : { ...l, n: l.n + line.n });
}

/** Drops anything a stale or edited saved cart could contain. */
export function cleanLines(value, catalog) {
  if (!Array.isArray(value)) return [];
  const good = value.filter(l => {
    const p = l && Object.hasOwn(catalog, l.slug) && catalog[l.slug];
    if (!p) return false;
    if (l.kind === 'weight') return Number.isSafeInteger(l.g) && l.g >= MIN_WEIGHT && l.g <= 1e9;
    return l.kind === 'pack' && p.packs.some(k => k.g === l.pack) && Number.isSafeInteger(l.n) && l.n > 0 && l.n < 1e5;
  });
  return good.reduce((a, l) => addLine(a, l.kind === 'weight'
    ? { slug: l.slug, kind: 'weight', g: l.g } : { slug: l.slug, kind: 'pack', pack: l.pack, n: l.n }), []);
}
