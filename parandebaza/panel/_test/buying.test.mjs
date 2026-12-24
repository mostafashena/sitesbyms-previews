import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buyLine, costs, costAfter, margin, standing, netTotal, fixLine, extraPerKg, lastBuy, changedPrice } from '../app/buying-core.js';
import { unit, gramsOf, replay } from '../app/core.js';
import { homeMade, seed } from '../app/seed.js';

const K = 1000, B = 50 * K;
const buy = (id, line, more = {}) => ({ id, type: 'in', wh: 'a', supplier: 's', lines: [{ slug: 'x', size: line.size, ...buyLine(line) }], ...more });
const bags = (n, price, g = n * B, per = 'kg') => ({ size: B, n, g, per, price });

test('a line per kilo is billed on real weight, a line per bag on the count', () => {
  const kg = buyLine(bags(20, 30_000, 991 * K)), bag = buyLine(bags(20, 1_500_000, 991 * K, 'unit'));
  assert.deepEqual(kg.units, [unit(B, 20, 991 * K)]); assert.equal(kg.total, 29_730_000);
  assert.equal(bag.total, 30_000_000); assert.ok(bag.perKg > 30_000);
  assert.equal(buyLine(bags(1.5, 100)), null);
  assert.equal(buyLine(bags(2, 100, 0)), null);
  assert.equal(buyLine({ size: 0, g: 0, per: 'kg', price: 5 }), null);
  assert.equal(buyLine({ size: 500, n: 4, g: 0, per: 'unit', price: 10_000 }).g, 2 * K);
});

test('cost is a weighted average and carries freight and unloading', () => {
  const a = buy('in-1', bags(10, 20_000)), b = buy('in-2', bags(30, 24_000), { freight: 1_200_000, unload: 300_000 });
  assert.equal(extraPerKg(b), 1000);
  assert.equal(costs([a]).x.perKg, 20_000);
  assert.equal(costs([a, b]).x.perKg, (500 * 20_000 + 1500 * 25_000) / 2000);
  assert.equal(costAfter(costs([a]), b.lines, 1000, 'x'), costs([a, b]).x.perKg);
  const sale = { id: 'out-1', type: 'out', wh: 'a', lines: [{ slug: 'x', units: [unit(B, 4)], loose: 0 }] };
  assert.equal(costs([a, sale]).x.perKg, 20_000);
  assert.equal(costs([a, sale]).x.g, 300 * K);
});

test('a return lowers the bill and what is left of the purchase', () => {
  const a = buy('in-1', bags(10, 20_000), { freight: 100_000 });
  const back = { id: 'back-1', type: 'back', dir: 'out', ref: 'in-1', wh: 'a', lines: [{ slug: 'x', line: 0, units: [unit(B, 2)], loose: 0, total: 2_000_000 }] };
  assert.equal(netTotal([a, back], a), 8_100_000);
  assert.equal(gramsOf(standing([a, back], a)[0].units), 400 * K);
});

test('a correction puts right weight, price, bill and cost', () => {
  const a = buy('in-1', bags(10, 20_000)), was = standing([a], a)[0];
  assert.equal(fixLine(0, was, { units: was.units, loose: 0, perKg: 20_000 }, 0), null);
  const line = fixLine(0, was, { units: [unit(B, 10, 498 * K)], loose: 0, perKg: 21_000 }, 0);
  const fix = { id: 'fix-1', type: 'fix', ref: 'in-1', wh: 'a', lines: [line] }, docs = [a, fix];
  assert.equal(netTotal(docs, a), 498 * 21_000);
  assert.equal(gramsOf(standing(docs, a)[0].units), 498 * K);
  assert.equal(gramsOf(replay(docs).a.x.units), 498 * K);
  assert.ok(Math.abs(costs(docs).x.perKg - 21_000) < 1);
});

test('kilos taken off the bags of a sale never went to the customer', () => {
  const sale = { id: 'out-1', type: 'out', lines: [{ slug: 'x', units: [unit(B, 20, 1006 * K)], loose: -6 * K, perKg: 1 }] }, left = standing([sale], sale)[0];
  assert.equal(gramsOf(left.units, left.loose), 1000 * K); assert.equal(left.loose, 0);
});

test('margins', () => {
  assert.equal(margin(120, 100), .2); assert.equal(margin(90, 100), -.1); assert.equal(margin(0, 100), null); assert.equal(margin(100, 0), null);
});

test('sample products sell above their cost and every purchase bill is sound', () => {
  const { docs, products: all } = seed(Date.parse('2026-12-23T12:00:00Z')), products = all.filter(p => !/^v\d/.test(p.slug)), c = costs(docs), stock = replay(docs);
  for (const p of products) {
    assert.ok(margin(p.wholesale || Math.min(...p.packs.map(k => k.perKg)), c[p.slug].perKg) > 0, p.slug);
    assert.equal(!lastBuy(docs, p.slug), homeMade(p), p.slug);
    assert.ok((p.loose.on ? p.loose.perKg > p.wholesale : !p.loose.perKg) && p.packs.every(k => k.perKg > 0), p.slug);
    const here = Object.values(stock).reduce((s, w) => s + (w[p.slug] ? gramsOf(w[p.slug].units, w[p.slug].loose) : 0), 0);
    const road = docs.filter(d => d.type === 'move' && !d.received).flatMap(d => d.lines).filter(l => l.slug === p.slug).reduce((s, l) => s + gramsOf(l.units, l.loose), 0);
    assert.equal(c[p.slug].g, here + road, p.slug);
  }
  for (const d of docs.filter(d => d.type === 'in' || d.type === 'out')) { assert.ok(netTotal(docs, d) >= 0, d.id); assert.ok(d.lines.every(l => l.total > 0), d.id); }
});

test('a price changes by percent or by toman per kilo, and is rounded', () => {
  assert.equal(changedPrice(20_000, { g: 0, by: 5, unit: 'pct', round: 100 }), 21_000);
  assert.equal(changedPrice(6_120, { g: 200, by: 5, unit: 'pct', round: 100 }), 6_400);
  assert.equal(changedPrice(6_000, { g: 200, by: 1_000, unit: 'toman', round: 1 }), 6_200);
  assert.equal(changedPrice(20_000, { g: 0, by: -10, unit: 'pct', round: 1 }), 18_000);
  // The other packs of a product follow its main price: 132,000 to 145,200 is ten percent.
  assert.equal(changedPrice(39_600, { g: 200, by: (145_200 / 132_000 - 1) * 100, unit: 'pct', round: 100 }), 43_600);
});
