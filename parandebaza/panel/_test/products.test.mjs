import { test } from 'node:test';
import assert from 'node:assert/strict';
import { problems, withCodes, nextCode, figures, freeCell, transactions, kindOf, shortages } from '../app/products-core.js';
import { replay, unit, gramsOf, cellGrams, cellOf } from '../app/core.js';
import { allHeld } from '../app/orders-core.js';
import { seed, warehouses } from '../app/seed.js';

const K = 1000, whs = Object.keys(warehouses);
const make = (over = {}) => withCodes({ slug: 'x', code: '101', name: 'ارزن سفید ایرانی', kind: 'millet', birds: [], text: '', active: true, site: true, gallery: ['a'],
  packs: [{ g: 50 * K, code: '', on: true, site: true }, { g: 200, code: '', on: true, site: true }], loose: { code: '' }, ...over });
const fields = (...a) => problems(...a).map(x => x[0]);

test('codes are filled in and never repeated', () => {
  const p = make();
  assert.deepEqual([...p.packs.map(k => k.code), p.loose.code], ['101-1', '101-2', '101-0']);
  assert.equal(withCodes({ ...p, packs: [...p.packs, { g: 500, code: '' }] }).packs[1].code, '101-3');
  assert.equal(nextCode([p, { code: 'AB' }]), '102');
});

test('a sound product has no problems; two grades are two products', () => {
  const a = make();
  assert.deepEqual(problems(a, [a], []), []);
  assert.deepEqual(problems(make({ slug: 'y', code: '102', name: 'ارزن سفید خارجی' }), [a], []), []);
  assert.deepEqual(fields(make({ slug: 'y', code: '102' }), [a], []), ['name']);
  assert.ok(fields(make({ slug: 'y', name: 'دیگری' }), [a], []).includes('code'));
});

test('a product on the site needs a photo and a size on the site', () => {
  assert.deepEqual(fields(make({ gallery: [] }), [], []), ['gallery']);
  assert.deepEqual(fields(make({ gallery: [], site: false }), [], []), []);
  assert.deepEqual(fields(make({ packs: [{ g: 200, code: '1', on: true, site: false }] }), [], []), ['packs']);
  assert.ok(fields(make({ packs: [{ g: NaN, code: '1', on: true, site: true }] }), [], []).includes('packs'));
});

test('a size with transactions cannot be dropped or change weight', () => {
  const old = make(), docs = [{ type: 'in', wh: 'a', lines: [{ slug: 'x', units: [unit(200, 1)], loose: 0 }] }];
  assert.deepEqual(problems(old, [old], docs, old), []);
  assert.deepEqual(fields(make({ packs: old.packs.filter(k => k.g !== 200) }), [old], docs, old), ['packs']);
  assert.deepEqual(problems(make({ packs: old.packs.filter(k => k.g === 200) }), [old], docs, old), []);
});

test('available, temporary and outgoing add up to what is in the warehouse', () => {
  const stock = replay([{ type: 'in', wh: 'a', lines: [{ slug: 'x', units: [unit(50 * K, 11, 549 * K)], loose: 5 * K }] }]);
  const held = [{ kind: 'temp', wh: 'a', slug: 'x', units: [unit(50 * K, 2)], loose: 0 }, { kind: 'out', wh: 'a', slug: 'x', units: [unit(50 * K, 3)], loose: 1 * K }];
  const { rows, total } = figures(stock, held, ['a'], 'x');
  assert.deepEqual(rows.get(50 * K), { free: { n: 6, g: 299 * K }, temp: { n: 2, g: 100 * K }, out: { n: 3, g: 150 * K } });
  assert.deepEqual(total, { free: 303 * K, temp: 100 * K, out: 151 * K });
  assert.equal(cellGrams(freeCell(stock, held, 'a', 'x')), 303 * K);
  assert.equal(freeCell(stock, [{ ...held[0], units: [unit(50 * K, 12)] }], 'a', 'x'), null);
});

test('when every bag is held, their real weight is held too', () => {
  const stock = { a: { x: { units: [unit(50 * K, 2, 99 * K)], loose: 0 } } }, held = [{ kind: 'out', wh: 'a', slug: 'x', units: [unit(50 * K, 2, 100 * K)], loose: 0 }];
  assert.deepEqual(figures(stock, held, ['a'], 'x').total, { free: 0, temp: 0, out: 99 * K });
  assert.deepEqual(freeCell(stock, held, 'a', 'x'), { units: [], loose: 0 });
});

test('sample products are sound and their transactions add up to the stock', () => {
  for (const at of ['2026-12-23T05:10:00Z', '2027-03-21T19:00:00Z', '2027-06-01T20:29:00Z']) {
    const { docs, products, orders, carts } = seed(Date.parse(at)), held = allHeld(orders, carts, Date.parse(at)), stock = replay(docs), kinds = new Set();
    for (const p of products) {
      assert.deepEqual(problems(p, products, docs, p), []);
      for (const wh of whs) {
        const tx = transactions(docs, p.slug, wh);
        tx.forEach(t => kinds.add(kindOf(t.d)));
        assert.equal(tx.at(-1)?.left ?? 0, cellGrams(cellOf(stock, wh, p.slug)));
        assert.ok(freeCell(stock, held, wh, p.slug));
      }
      const road = docs.filter(d => d.type === 'move' && !d.received).flatMap(d => d.lines).filter(l => l.slug === p.slug).reduce((s, l) => s + gramsOf(l.units), 0);
      const t = figures(stock, held, whs, p.slug).total;
      assert.equal(transactions(docs, p.slug, null).at(-1)?.left ?? 0, t.free + t.temp + t.out + road);
    }
    assert.deepEqual([...kinds].sort(), ['back', 'fix', 'in', 'move', 'out']);
  }
});

test('a shortage is an active product under its minimum, emptiest first', () => {
  const list = [make({ slug: 'a', min: 100 }), make({ slug: 'b', min: 100 }), make({ slug: 'c' }), make({ slug: 'd', min: 100, active: false })], free = { a: 60, b: 10, c: 0, d: 0 };
  assert.deepEqual(shortages(list, s => free[s]).map(x => x.p.slug), ['b', 'a']);
  assert.ok(fields(make({ min: NaN }), [], []).includes('min'));
});
