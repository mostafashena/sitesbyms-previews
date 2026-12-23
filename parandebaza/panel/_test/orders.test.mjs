import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allHeld, cartLive, late, pickAll, checkPick, paidShare, REMIND_MS } from '../app/orders-core.js';
import { unit, replay } from '../app/core.js';
import { figures, freeCell } from '../app/products-core.js';
import { netTotal } from '../app/buying-core.js';
import { seed, warehouses } from '../app/seed.js';

const K = 1000, B = 50 * K, stock = { a: { x: { units: [unit(B, B, 5), unit(B, 49 * K, 2)], loose: 5 * K } } };
const order = (over = {}) => ({ id: 'out-1', status: 'queue', wh: 'a', at: 0, lines: [{ slug: 'x', units: [unit(B, B, 2)], loose: 0, opened: [] }], ...over });

test('an order is outgoing, a cart is temporary, and both leave the available stock', () => {
  const held = allHeld([order()], [{ id: 'c', wh: 'a', until: 10, lines: [{ slug: 'x', units: [], loose: 3 * K }] }], 5), f = figures(stock, held, ['a'], 'x').total;
  assert.deepEqual(f, { free: 353 * K - 103 * K, temp: 3 * K, out: 100 * K });
});

test('goods come back when a cart runs out or an order is cancelled', () => {
  const cart = { id: 'c', wh: 'a', until: 10, lines: order().lines };
  assert.ok(cartLive(cart, 9)); assert.ok(!cartLive(cart, 10));
  assert.deepEqual(allHeld([order({ status: 'cancelled' })], [cart], 10), []);
  assert.deepEqual(allHeld([order()], [], 0, 'out-1'), []);
});

test('a bag that has to be opened is kept whole', () => {
  const [got] = pickAll([{ slug: 'x', size: 0, g: 460 * K }], () => ({ units: [unit(B, B, 10)], loose: 0 }));
  const held = allHeld([order({ lines: [{ slug: 'x', ...got }] })], [], 0);
  assert.equal(held[0].loose, 0);
  assert.equal(held[0].units.reduce((s, u) => s + u.n, 0), 10);
});

test('the reminder comes after 24 hours, only for undecided customers', () => {
  assert.ok(!late(order({ status: 'wait' }), REMIND_MS)); assert.ok(late(order({ status: 'wait' }), REMIND_MS + 1)); assert.ok(!late(order(), REMIND_MS * 3));
});

test('a light pick is short, loose stock completes it, and a bag is opened when needed', () => {
  const line = { slug: 'x', size: B, n: 3 }, cell = () => structuredClone(stock.a.x), light = { units: [unit(B, B, 1), unit(B, 49 * K, 2)], loose: 0 };
  assert.equal(checkPick(cell(), line, light).diff, 2 * K);
  assert.equal(checkPick(cell(), line, { ...light, loose: 2 * K }).diff, 0);
  assert.equal(checkPick(cell(), line, { units: [unit(B, B, 2)], loose: 50 * K }).opened.length, 1);
  assert.equal(checkPick(cell(), line, { units: [unit(B, B, 9)], loose: 0 }).bad, 'stock');
  assert.equal(checkPick(cell(), line, { units: [unit(B, B, NaN)], loose: 0 }).bad, 'number');
});

test('a full return gives back what was paid, and damaged goods stay out of stock', () => {
  const sale = { id: 'out-1', type: 'out', wh: 'a', off: 100, lines: [{ slug: 'x', units: [unit(B, B, 1)], loose: 0, total: 1000 }] };
  assert.equal(paidShare(sale), .9);
  const back = { id: 'back-1', type: 'back', dir: 'in', ref: 'out-1', wh: 'a', lines: [{ slug: 'x', line: 0, units: [], loose: 0, bad: [unit(B, B, 1)], badLoose: 0, total: 900 }] };
  const open = { id: 'o', type: 'open', wh: 'a', lines: [{ slug: 'x', units: [unit(B, B, 1)], loose: 0 }] };
  assert.equal(netTotal([open, sale, back], sale), 0);
  assert.deepEqual(replay([open, sale, back]).a.x.units, []);
});

test('sample orders and carts are complete and fit the stock', () => {
  for (const at of ['2026-12-23T05:10:00Z', '2027-03-21T19:00:00Z', '2027-06-01T20:29:00Z']) {
    const now = Date.parse(at), { docs, orders, carts, products } = seed(now), kept = allHeld(orders, carts, now), s = replay(docs);
    for (const p of products) for (const wh of Object.keys(warehouses)) assert.ok(freeCell(s, kept, wh, p.slug), `${at} ${p.slug}`);
    assert.equal(new Set([...docs, ...orders].map(d => d.id)).size, docs.length + orders.length);
    assert.equal(orders.filter(o => late(o, now)).length, 1);
    for (const o of [...orders, ...carts]) for (const l of o.lines) { const c = l.units.reduce((a, u) => a + u.n * u.w, l.loose); assert.equal(c, l.g, at); }
  }
});
