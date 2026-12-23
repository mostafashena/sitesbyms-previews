import test from 'node:test';
import assert from 'node:assert/strict';
import { products } from '../../assets/catalog.js';
import { search } from '../../assets/search.js';

const names = (t, list = products) => search(list, t).map(p => p.slug);
test('names come first', () => {
  assert.equal(names('ارزن سفید')[0], 'white-millet');
  assert.equal(names('جوجه')[0], 'chick-feed');
});
test('a bird finds its feed', () => assert.ok(names('قناری').includes('canary-mix') && names('کبوتر').includes('pigeon-mix')));
test('Arabic letters and half spaces do not matter', () => {
  assert.deepEqual(names('قناري'), names('قناری'));
  assert.deepEqual(names('تخم گذار'), names('تخم‌گذار'));
  assert.equal(names('تخم گذار')[0], 'layer-feed');
});
test('nothing typed gives everything, nonsense gives nothing', () => {
  assert.equal(names('').length, products.length); assert.equal(names('زرافه').length, 0);
});
test('one product is found among 500', () => {
  const many = Array.from({ length: 500 }, (_, i) => ({ ...products[i % products.length], slug: `x${i}`, name: `${products[i % products.length].name} نمونه ${i}` }));
  assert.equal(names('ارزن نمونه 340', many)[0], 'x340');
  const t = performance.now(); for (let i = 0; i < 100; i++) search(many, 'ارزن سفید');
  assert.ok(performance.now() - t < 1000);
});
