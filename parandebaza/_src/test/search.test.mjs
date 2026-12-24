import test from 'node:test';
import assert from 'node:assert/strict';
import { products } from '../../assets/catalog.js';
import { search } from '../../assets/search.js';

const names = (t, list = products) => search(list, t).map(p => p.slug);
test('names come first', () => {
  assert.equal(names('ارزن خارجی')[0], 'foreign-millet');
  assert.equal(names('استارتر')[0], 'gohardaneh-starter');
});
test('a bird finds its feed', () => assert.ok(names('عروس هلندی').includes('cockatiel-mix') && names('کبوتر').includes('pigeon-mix')));
test('Arabic letters and half spaces do not matter', () => {
  assert.deepEqual(names('خارجي'), names('خارجی'));
  assert.deepEqual(names('تخم گذار'), names('تخم‌گذار'));
  assert.equal(names('تخم گذار')[0], 'gohardaneh-layer');
});
test('a brand finds all its products', () => {
  assert.equal(names('گوهردانه').length, 5); assert.equal(names('آویزدانه').length, 5); assert.equal(names('صابر').length, 3); assert.equal(names('سحرآمیز').length, 2); assert.equal(names('سپهر').length, 8); assert.equal(names('4pet')[0], 'cat-food-4pet');
});
test('nothing typed gives everything, nonsense gives nothing', () => {
  assert.equal(names('').length, products.length); assert.equal(names('زرافه').length, 0);
});
test('one product is found among 500', () => {
  const many = Array.from({ length: 500 }, (_, i) => ({ ...products[i % products.length], slug: `x${i}`, name: `${products[i % products.length].name} نمونه ${i}` }));
  assert.equal(names(`ارزن نمونه ${products.length * 6}`, many)[0], `x${products.length * 6}`);
  const t = performance.now(); for (let i = 0; i < 100; i++) search(many, 'ارزن خارجی');
  assert.ok(performance.now() - t < 1000);
});
