import { test } from 'node:test';
import assert from 'node:assert/strict';
import { apply, replay, pick, unit, weightOf, gramsOf, cellGrams, cellOf } from '../app/core.js';
import { seed } from '../app/seed.js';

const K = 1000, B = 50 * K, open = (units, loose = 0, wh = 'a') => ({ id: 'o' + wh, type: 'open', wh, lines: [{ slug: 'x', units, loose }] });

test('one ton is planned from real bag weights and completed with loose goods', () => {
  const cell = { units: [unit(B, 20, 991 * K)], loose: 15 * K }, got = pick(cell, { size: 0, g: 1000 * K });
  assert.deepEqual(got.units, [unit(B, 20, 991 * K)]);
  assert.equal(got.loose, 9 * K); assert.equal(got.short, 0);
  assert.equal(cellGrams(cell), 6 * K);
});

test('what heavy bags carry too much goes back to loose stock', () => {
  const stock = {}; apply(stock, open([unit(B, 40, 2012 * K)]));
  const got = pick(structuredClone(cellOf(stock, 'a', 'x')), { size: 0, g: 1000 * K });
  assert.equal(got.units[0].n, 20); assert.equal(got.loose, -6 * K); assert.equal(gramsOf(got.units, got.loose), 1000 * K);
  assert.ok(apply(stock, { type: 'out', wh: 'a', lines: [{ slug: 'x', ...got }] }));
  assert.equal(cellGrams(cellOf(stock, 'a', 'x')), 1012 * K); assert.equal(cellOf(stock, 'a', 'x').loose, 6 * K);
});

test('a bag is opened when loose stock cannot fill the gap', () => {
  const cell = { units: [unit(B, 3)], loose: 0 }, got = pick(cell, { size: 0, g: 60 * K });
  assert.deepEqual(got.units, [unit(B, 1)]); assert.deepEqual(got.opened, [unit(B, 1)]);
  assert.equal(got.loose, 10 * K); assert.equal(cell.loose, 40 * K);
  const stock = {};
  apply(stock, open([unit(B, 3)]));
  assert.ok(apply(stock, { type: 'out', wh: 'a', lines: [{ slug: 'x', ...got }] }));
  assert.equal(cellGrams(cellOf(stock, 'a', 'x')), 90 * K);
});

test('bags taken at their average leave the exact rest, and the last ones take what is left', () => {
  const u = unit(B, 3, 149 * K);
  assert.equal(weightOf(u, 1), 49_700); assert.equal(weightOf(u, 3), 149 * K); assert.equal(weightOf(unit(200, 5), 2), 400);
});

test('a weight that is left without bags stays in the books until it is corrected', () => {
  const docs = [open([unit(B, 2, 99 * K)]), { type: 'out', wh: 'a', lines: [{ slug: 'x', units: [unit(B, 2, 98 * K)], loose: 0 }] }];
  assert.equal(cellGrams(cellOf(replay(docs), 'a', 'x')), 1 * K);
  docs.push({ type: 'fix', wh: 'a', lines: [{ slug: 'x', units: [unit(B, 0, -1 * K)], loose: 0 }] });
  assert.deepEqual(cellOf(replay(docs), 'a', 'x').units, []);
  docs.push({ type: 'fix', wh: 'a', lines: [{ slug: 'x', units: [unit(B, -1)], loose: 0 }] });
  assert.equal(replay(docs), null);
});

test('shortage is reported, never hidden', () => {
  assert.equal(pick({ units: [unit(B, 1)], loose: 0 }, { size: 0, g: 80 * K }).short, 30 * K);
  assert.equal(pick({ units: [unit(200, 3)], loose: 9 * K }, { size: 200, n: 5 }).short, 400);
});

test('two lines of one product share the same stock', () => {
  const cell = { units: [unit(B, 2)], loose: 0 };
  assert.equal(pick(cell, { size: 50 * K, n: 2 }).short, 0);
  assert.equal(pick(cell, { size: 0, g: 1 * K }).short, 1 * K);
});

test('a transfer leaves one warehouse now and reaches the other on receipt', () => {
  const move = { id: 'm', type: 'move', wh: 'a', to: 'b', received: null, lines: [{ slug: 'x', units: [unit(B, 2)], loose: 0 }] };
  const docs = [open([unit(B, 5)]), move];
  let s = replay(docs);
  assert.equal(cellGrams(cellOf(s, 'a', 'x')), 150 * K);
  assert.equal(cellGrams(cellOf(s, 'b', 'x')), 0);
  move.received = 1; s = replay(docs);
  assert.equal(cellGrams(cellOf(s, 'b', 'x')), 100 * K);
});

test('sample data balances on every start time', () => {
  for (const at of ['2026-12-23T05:10:00Z', '2026-12-25T12:00:00Z', '2027-03-21T19:00:00Z', '2027-06-01T20:29:00Z']) {
    const now = Date.parse(at), { docs } = seed(now), stock = replay(docs);
    assert.ok(stock);
    assert.ok(docs.every((d, i) => d.at <= now && (!i || d.at >= docs[i - 1].at)), at);
    assert.equal(new Set(docs.map(d => d.id)).size, docs.length);
    for (const d of docs) for (const l of d.lines) {
      if (d.type === 'out') assert.equal(gramsOf(l.units, l.loose), l.g);
      if (d.type === 'pack') assert.equal(gramsOf(l.units, l.loose), gramsOf(l.made, l.madeLoose) + l.waste);
    }
  }
});
