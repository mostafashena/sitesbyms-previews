import { test } from 'node:test';
import assert from 'node:assert/strict';
import { apply, replay, pick, unit, unitsIn, gramsOf, cellGrams, cellOf, canVoid, lineMove } from '../app/core.js';
import { seed, warehouses } from '../app/seed.js';

const K = 1000, open = (units, loose = 0, wh = 'a') => ({ id: 'o' + wh, type: 'open', wh, lines: [{ slug: 'x', units, loose }] });

test('one ton is delivered in full although two bags are light', () => {
  const cell = { units: [unit(50 * K, 50 * K, 18), unit(50 * K, 49 * K, 2)], loose: 5 * K };
  const got = pick(cell, { size: 0, g: 1000 * K });
  assert.equal(gramsOf(got.units, got.loose), 1000 * K);
  assert.equal(got.loose, 2 * K);
  assert.equal(got.short, 0);
  assert.equal(cellGrams(cell), 3 * K);
});

test('a bag is opened when loose stock cannot fill the gap', () => {
  const cell = { units: [unit(50 * K, 50 * K, 3)], loose: 0 };
  const got = pick(cell, { size: 0, g: 60 * K });
  assert.deepEqual(got.units, [unit(50 * K, 50 * K, 1)]);
  assert.deepEqual(got.opened, [unit(50 * K, 50 * K, 1)]);
  assert.equal(got.loose, 10 * K);
  assert.equal(cell.loose, 40 * K);
  const stock = {};
  apply(stock, open([unit(50 * K, 50 * K, 3)]));
  assert.ok(apply(stock, { type: 'out', wh: 'a', lines: [{ slug: 'x', ...got }] }));
  assert.equal(cellGrams(cellOf(stock, 'a', 'x')), 90 * K);
});

test('shortage is reported, never hidden', () => {
  assert.equal(pick({ units: [unit(50 * K, 50 * K, 1)], loose: 0 }, { size: 0, g: 80 * K }).short, 30 * K);
  assert.equal(pick({ units: [unit(200, 200, 3)], loose: 9 * K }, { size: 200, n: 5 }).short, 400);
});

test('two lines of one product share the same stock', () => {
  const cell = { units: [unit(50 * K, 50 * K, 2)], loose: 0 };
  assert.equal(pick(cell, { size: 50 * K, n: 2 }).short, 0);
  assert.equal(pick(cell, { size: 0, g: 1 * K }).short, 1 * K);
});

test('purchase keeps real weights in separate groups', () => {
  assert.equal(gramsOf(unitsIn(50 * K, 100, [{ w: 49 * K, n: 2 }])), 4998 * K);
  assert.equal(unitsIn(50 * K, 1, [{ w: 49 * K, n: 2 }]), null);
});

test('a transfer leaves one warehouse now and reaches the other on receipt', () => {
  const move = { id: 'm', type: 'move', wh: 'a', to: 'b', received: null, lines: [{ slug: 'x', units: [unit(50 * K, 50 * K, 2)], loose: 0 }] };
  const docs = [open([unit(50 * K, 50 * K, 5)]), move];
  let s = replay(docs);
  assert.equal(cellGrams(cellOf(s, 'a', 'x')), 150 * K);
  assert.equal(cellGrams(cellOf(s, 'b', 'x')), 0);
  move.received = 1; s = replay(docs);
  assert.equal(cellGrams(cellOf(s, 'b', 'x')), 100 * K);
});

test('a purchase whose goods were sold cannot be cancelled', () => {
  const docs = [{ id: 'p', type: 'in', wh: 'a', lines: [{ slug: 'x', units: [unit(50 * K, 50 * K, 1)], loose: 0 }] },
    { id: 's', type: 'out', wh: 'a', lines: [{ slug: 'x', units: [unit(50 * K, 50 * K, 1)], loose: 0 }] }];
  assert.equal(canVoid(docs, 'p'), false);
  assert.equal(canVoid(docs, 's'), true);
});

test('sample data balances on every start time', () => {
  for (const at of ['2026-12-23T05:10:00Z', '2026-12-25T12:00:00Z', '2027-03-21T19:00:00Z', '2027-06-01T20:29:00Z']) {
    const now = Date.parse(at), { docs } = seed(now), stock = replay(docs);
    assert.ok(stock);
    assert.ok(docs.every((d, i) => d.at <= now && (!i || d.at >= docs[i - 1].at)), at);
    assert.equal(new Set(docs.map(d => d.id)).size, docs.length);
    for (const wh of Object.keys(warehouses)) for (const [slug, c] of Object.entries(stock[wh])) {
      const moved = docs.reduce((s, d) => s + d.lines.filter(l => l.slug === slug).reduce((a, l) => a + lineMove(d, l, wh), 0), 0);
      assert.equal(cellGrams(c), moved);
    }
    for (const d of docs) for (const l of d.lines) {
      if (d.type === 'out') assert.equal(gramsOf(l.units, l.loose), l.g);
      if (d.type === 'pack') assert.equal(gramsOf(l.units, l.loose), gramsOf(l.made, l.madeLoose) + l.waste);
    }
  }
});
