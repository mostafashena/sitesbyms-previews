import test from 'node:test';
import assert from 'node:assert/strict';
import { bySlug, products, BAG } from '../../assets/catalog.js';
import * as E from '../../assets/engine.js';
import * as F from '../../assets/format.js';

const w = (slug, g) => ({ slug, kind: 'weight', g });
const p = (slug, pack, n) => ({ slug, kind: 'pack', pack, n });
const q = (...l) => E.quoteCart(l, bySlug);
const sum = L => L.bags.reduce((s, b) => s + b.w * b.n, 0) + L.loose + (L.packs ? L.packs.w * L.packs.n : 0);

test('one ton is charged and delivered as 1,000 kg although two bags are light', () => {
  const r = q(w('white-millet', 1e6)), l = r.lines[0];
  assert.deepEqual(l.load.bags, [{ w: 50000, n: 18 }, { w: 49000, n: 2 }]);
  assert.equal(l.load.loose, 2000);
  assert.equal(r.total, 19_000_000);
  assert.equal(sum(l.load), 1e6);
  assert.ok(r.ok);
});
test('20 bags cost and weigh the same as one ton', () => {
  const a = q(p('white-millet', BAG, 20)), b = q(w('white-millet', 1e6));
  assert.equal(a.total, b.total);
  assert.deepEqual(a.lines[0].load, b.lines[0].load);
});
test('grams are sold from loose stock at the loose price', () => {
  const l = q(w('white-millet', 350)).lines[0];
  assert.equal(l.total, 7700);
  assert.deepEqual([l.load.bags.length, l.load.loose, l.load.opened], [0, 350, 0]);
});
test('a bag is opened when loose stock is not enough', () => {
  const r = q(w('white-millet', 45_000), w('white-millet', 45_000));
  assert.ok(r.ok);
  assert.equal(r.lines[1].load.opened, 1);
});
test('small packs keep their own price and stock', () => {
  assert.equal(q(p('white-millet', 200, 3)).total, 18_000);
  assert.equal(q(p('white-millet', 200, 141)).ok, false);
});
test('price steps count all bags and kilos of one product', () => {
  const r = q(p('white-millet', BAG, 5), w('white-millet', 250_000));
  assert.ok(r.lines.every(l => l.tier === 'wholesale'));
});
test('two lines cannot reserve the same bag', () => {
  const all = E.stockGrams(E.openStock(bySlug['layer-feed']));
  assert.ok(q(w('layer-feed', all)).ok);
  const r = q(p('layer-feed', BAG, 10), w('layer-feed', all - 400_000));
  assert.equal(r.ok, false);
  assert.equal(r.lines[1].load.short, 100_000);
});
test('any weight in stock is delivered exactly', () => {
  for (const pr of products) {
    const max = E.stockGrams(E.openStock(pr));
    for (let i = 0; i < 4000; i++) {
      const g = 100 + Math.floor(Math.random() * (max - 100));
      const l = q(w(pr.slug, g)).lines[0];
      assert.equal(sum(l.load), g); assert.equal(l.load.short, 0);
    }
    assert.equal(q(w(pr.slug, max + 1)).lines[0].load.short, 1);
  }
});
test('better step is offered only when it costs no more', () => {
  const m = bySlug['white-millet'];
  assert.equal(E.betterStep(m, 40_000), null);
  assert.equal(E.betterStep(m, 49_000).total, 1_000_000);
  assert.equal(E.betterStep(m, 490_000).grams, 500_000);
  assert.equal(E.betterStep(m, 600_000), null);
});
test('saved carts are cleaned', () => {
  const r = E.cleanLines([null, { slug: '__proto__' }, w('white-millet', -5), w('gone', 500), p('white-millet', 300, 1),
    p('white-millet', 200, 1.5), p('white-millet', 200, 2), p('white-millet', 200, 1)], bySlug);
  assert.deepEqual(r, [p('white-millet', 200, 3)]);
});
test('amounts typed in Persian are read', () => {
  assert.deepEqual(['۱٬۲۰۰', '۲٫۵', '۲/۵', '2.5', '١٠', ' ۵ '].map(F.readAmount), [1200, 2.5, 2.5, 2.5, 10, 5]);
  for (const s of ['', 'abc', '1.2.3', '-4', '.']) assert.ok(Number.isNaN(F.readAmount(s)), s);
});
test('weights read naturally', () => {
  assert.deepEqual([200, 1500, 50000, 1e6, 1049000, 1250000].map(F.weight), ['۲۰۰ گرم', '۱٫۵ کیلو', '۵۰ کیلو', '۱ تن', '۱٬۰۴۹ کیلو', '۱٫۲۵ تن']);
  assert.deepEqual([200, 5000, 49000, 50000].map(F.packName), ['بستهٔ ۲۰۰ گرمی', 'بستهٔ ۵ کیلویی', 'کیسهٔ ۴۹ کیلویی', 'کیسهٔ ۵۰ کیلویی']);
});
