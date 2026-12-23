import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allHeld, cartLive, late, pickAll, ship, siteLine, paidShare, REMIND_MS } from '../app/orders-core.js';
import { unit, replay, gramsOf } from '../app/core.js';
import { figures, freeCell } from '../app/products-core.js';
import { netTotal } from '../app/buying-core.js';
import { seed, warehouses } from '../app/seed.js';

const K = 1000, B = 50 * K, stock = { a: { x: { units: [unit(B, 7, 348 * K)], loose: 5 * K } } };
const order = (over = {}) => ({ id: 'out-1', status: 'queue', wh: 'a', at: 0, lines: [{ slug: 'x', units: [unit(B, 2)], loose: 0, opened: [] }], ...over });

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
  const [got] = pickAll([{ slug: 'x', size: 0, g: 460 * K }], () => ({ units: [unit(B, 10)], loose: 0 }));
  const held = allHeld([order({ lines: [{ slug: 'x', ...got }] })], [], 0);
  assert.equal(held[0].loose, 0);
  assert.equal(held[0].units.reduce((s, u) => s + u.n, 0), 10);
});

test('the reminder comes after 24 hours, only for undecided customers', () => {
  assert.ok(!late(order({ status: 'wait' }), REMIND_MS)); assert.ok(late(order({ status: 'wait' }), REMIND_MS + 1)); assert.ok(!late(order(), REMIND_MS * 3));
});

test('an order by weight leaves only when loose goods make it exact', () => {
  const cell = () => ({ units: [unit(B, 30, 1490 * K)], loose: 20 * K }), ton = { slug: 'x', size: 0, g: 1000 * K }, on = (bags, g, c = cell()) => ship(c, ton, { bags: { [B]: bags }, g });
  assert.equal(on(20, 991 * K).loose, 9 * K);
  assert.equal(on(20, 1006 * K).loose, -6 * K);
  for (const x of [on(20, 991 * K), on(20, 1006 * K)]) assert.equal(gramsOf(x.units, x.loose), 1000 * K);
  assert.equal(on(19, 950 * K).opened[0].n, 1);
  assert.equal(on(20, 0).bad, 'empty'); assert.equal(on(20, 500 * K).bad, 'odd'); assert.equal(on(21, 1050 * K).bad, 'many'); assert.equal(on(31, 1500 * K).bad, 'stock'); assert.equal(on(NaN, 1).bad, 'number');
});

test('bags by count leave and are charged at what they weigh', () => {
  const cell = { units: [unit(B, 60, 2990 * K)], loose: 0 }, x = ship(cell, { slug: 'x', size: B, n: 50 }, { g: 2511 * K });
  assert.deepEqual(x, { units: [unit(B, 50, 2511 * K)], loose: 0, opened: [], g: 2511 * K, bad: '' });
  assert.deepEqual(cell.units, [unit(B, 10, 479 * K)]);
  assert.equal(ship({ units: [unit(500, 9)], loose: 0 }, { slug: 'x', size: 500, n: 4 }).g, 2 * K);
});

test('a bag bought on the site is owed by weight, a pack by count', () => {
  assert.deepEqual(siteLine({ slug: 'x', size: B, n: 2 }), { slug: 'x', size: 0, g: 100 * K, asked: { size: B, n: 2 } });
  assert.deepEqual(siteLine({ slug: 'x', size: 500, n: 2 }), { slug: 'x', size: 500, n: 2 });
});

test('a full return gives back what was paid, and damaged goods stay out of stock', () => {
  const sale = { id: 'out-1', type: 'out', wh: 'a', off: 100, lines: [{ slug: 'x', units: [unit(B, 1)], loose: 0, total: 1000 }] };
  assert.equal(paidShare(sale), .9);
  const back = { id: 'back-1', type: 'back', dir: 'in', ref: 'out-1', wh: 'a', lines: [{ slug: 'x', line: 0, units: [], loose: 0, bad: [unit(B, 1)], badLoose: 0, total: 900 }] };
  const open = { id: 'o', type: 'open', wh: 'a', lines: [{ slug: 'x', units: [unit(B, 1)], loose: 0 }] };
  assert.equal(netTotal([open, sale, back], sale), 0);
  assert.deepEqual(replay([open, sale, back]).a.x.units, []);
});

test('sample orders and carts are complete and fit the stock', () => {
  for (const at of ['2026-12-23T05:10:00Z', '2027-03-21T19:00:00Z', '2027-06-01T20:29:00Z']) {
    const now = Date.parse(at), { docs, orders, carts, products } = seed(now), kept = allHeld(orders, carts, now), s = replay(docs);
    for (const p of products) for (const wh of Object.keys(warehouses)) assert.ok(freeCell(s, kept, wh, p.slug), `${at} ${p.slug}`);
    assert.equal(new Set([...docs, ...orders].map(d => d.id)).size, docs.length + orders.length);
    assert.equal(orders.filter(o => late(o, now)).length, 1);
    for (const o of [...orders, ...carts]) for (const l of o.lines) { const c = gramsOf(l.units, l.loose); assert.equal(c, l.g, at); }
  }
});
