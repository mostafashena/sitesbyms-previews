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
test('a bag is opened when loose stock cannot top up light bags', () => {
  const stock = { bags: [[49_000, 60]], loose: 10_000, packs: {} };
  const l = E.allocate(stock, 1e6);
  assert.equal(sum(l), 1e6); assert.equal(l.short, 0); assert.equal(l.opened, 1);
});
test('loose goods are not sold online', () => {
  for (const pr of products) {
    assert.equal(pr.perKg.loose, undefined);
    const s = E.openStock(pr), max = E.sellable(s);
    assert.ok(max <= s.bags.reduce((n, [, k]) => n + k, 0) * BAG);
    assert.equal(q(w(pr.slug, max)).ok, true); assert.equal(q(w(pr.slug, max + BAG)).ok, false);
  }
  assert.deepEqual(E.cleanLines([w('white-millet', 1500), w('white-millet', 75_000), w('white-millet', 100_000)], bySlug), [w('white-millet', 100_000)]);
});
test('small packs keep their own price and stock', () => {
  assert.equal(q(p('white-millet', 200, 3)).total, 18_000);
  assert.equal(q(p('white-millet', 200, bySlug['white-millet'].stock.packs[200] + 1)).ok, false);
});
test('price steps count all bags and kilos of one product', () => {
  const r = q(p('white-millet', BAG, 5), w('white-millet', 250_000));
  assert.ok(r.lines.every(l => l.tier === 'wholesale'));
});
test('two lines cannot reserve the same bag', () => {
  const all = E.sellable(E.openStock(bySlug['layer-feed']));
  assert.ok(q(w('layer-feed', all)).ok);
  const r = q(p('layer-feed', BAG, 10), w('layer-feed', all - 400_000));
  assert.equal(r.ok, false);
  assert.equal(r.lines[1].load.short, 100_000);
});
test('every order of full bags in stock is delivered exactly', () => {
  for (const pr of products) {
    const max = E.sellable(E.openStock(pr));
    for (let g = BAG; g <= max; g += BAG) {
      const l = q(w(pr.slug, g)).lines[0];
      assert.equal(sum(l.load), g); assert.equal(l.load.short, 0);
    }
    assert.equal(q(w(pr.slug, max + BAG)).lines[0].load.short, BAG);
  }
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
  assert.deepEqual([200, 5000, 49000, 50000].map(F.packName), ['بسته ۲۰۰ گرمی', 'بسته ۵ کیلویی', 'کیسه ۴۹ کیلویی', 'کیسه ۵۰ کیلویی']);
});
test('an order of 10 big bags and 200 small packs is priced in one go', () => {
  const m = bySlug['white-millet'], r = q(p('white-millet', BAG, 10), p('white-millet', 200, 100));
  assert.equal(r.grams, 520_000);
  assert.equal(r.total, 500 * m.perKg.wholesale + 100 * 6000);
});
test('goods held or sold to others are not offered again', () => {
  const pr = bySlug['white-millet'], all = E.stockGrams(E.openStock(pr)), taken = [w('white-millet', 1e6), p('white-millet', 200, 100)];
  const left = E.stockAfter(pr, taken), max = E.sellable(left);
  assert.equal(E.stockGrams(left), all - 1e6);
  assert.equal(left.packs[200], pr.stock.packs[200] - 100);
  assert.equal(max, E.sellable(E.openStock(pr)) - 1e6);
  assert.equal(E.quoteCart([w('white-millet', max)], bySlug, taken).ok, true);
  assert.equal(E.quoteCart([w('white-millet', max + BAG)], bySlug, taken).ok, false);
});
test('amounts are written in words', () => {
  assert.deepEqual([0, 1000, 21, 1_019_000, 19_000_000, 110_305].map(F.words),
    ['صفر', 'هزار', 'بیست و یک', 'یک میلیون و نوزده هزار', 'نوزده میلیون', 'صد و ده هزار و سیصد و پنج']);
});
test('no text uses the hamza over he', async () => {
  const { readdirSync, readFileSync } = await import('node:fs');
  const root = new URL('../../', import.meta.url);
  for (const f of readdirSync(root, { recursive: true })) {
    if (/\.html$|assets.(?!search).*\.js$/.test(f)) assert.ok(!/ه\u0654|\u06C0/.test(readFileSync(new URL(f, root), 'utf8')), f);
  }
});
test('delivery is priced by weight and rounded up to a thousand', () => {
  assert.equal(E.shipCost('freight', 540_000), null);
  assert.equal(E.shipCost('city', 100_000), 120_000);
  assert.equal(E.shipCost('city', 540_000), 472_000);
  assert.equal(E.shipCost('pickup', 1e6), 0);
});
