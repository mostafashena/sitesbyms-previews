import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allows, whsOf, sees, roleText, userProblem, roles, perms } from '../app/access-core.js';
import { searchProducts, popular, withCodes } from '../app/products-core.js';
import { seed, warehouses } from '../app/seed.js';

const all = Object.keys(warehouses), user = (over = {}) => ({ id: 'u9', name: 'سارا', user: 'sara', pass: '123456', role: 'seller', can: [...roles.seller[1]], whs: [all[0]], on: true, ...over });
const data = seed(Date.parse('2026-12-23T12:00:00Z')), find = (text) => searchProducts(data.products, text, data.kinds, data.birds);

test('a user has only the chosen rights, and none when switched off', () => {
  assert.deepEqual(Object.keys(perms).filter(p => allows(user(), p)), ['out']);
  assert.equal(allows(user({ on: false }), 'out'), false);
  assert.equal(allows(user({ owner: true, can: [] }), 'users'), true);
  assert.equal(allows(null, 'out'), false);
});
test('documents follow the warehouses of the user, a transfer follows both of its ends', () => {
  assert.deepEqual(whsOf(user(), all), [all[0]]);
  assert.equal(sees(user(), all, { wh: all[1] }), false);
  assert.equal(sees(user(), all, { wh: all[1], to: all[0] }), true);
});
test('a changed role says so, and a user is checked before saving', () => {
  assert.equal(roleText(user()), 'فروشنده');
  assert.notEqual(roleText(user({ can: ['out', 'cost'] })), 'فروشنده');
  assert.equal(userProblem(user(), []), null);
  assert.equal(userProblem(user({ user: 'SARA', id: 'x' }), [user()])[0], 'user');
  for (const [k, over] of [['name', { name: ' ' }], ['pass', { pass: '1' }], ['can', { can: [] }], ['whs', { whs: [] }]]) assert.equal(userProblem(user(over), [])[0], k);
});
test('goods are found by name and weight, code, pack code, brand and bird among 250 products', () => {
  const kinds = { grain: 'غلات', feed: 'خوراک مرغ' }, birds = { pigeon: 'کبوتر', layer: 'مرغ تخم‌گذار' };
  const list = Array.from({ length: 250 }, (_, i) => withCodes({ slug: `x${i}`, code: String(101 + i), name: `${i % 2 ? 'ارزن' : 'گندم'} نوع ${i}`, brand: i === 7 ? 'گوهردانه' : '', kind: i % 2 ? 'grain' : 'feed', birds: [i % 3 ? 'pigeon' : 'layer'], packs: [{ g: 500, on: true }, { g: 50_000, on: true }], loose: { on: i !== 9 } }));
  const find = text => searchProducts(list, text, kinds, birds);
  assert.equal(find('ارزن نوع ۵۱ ۵۰۰')[0].p.slug, 'x51'); assert.equal(find('ارزن نوع 51 500')[0].size, 500);
  assert.equal(find('102')[0].p.code, '102'); assert.deepEqual([find('104-1')[0].p.slug, find('104-1')[0].size], ['x3', 500]);
  assert.deepEqual(find('گوهردانه').map(x => x.p.slug), ['x7']);
  assert.ok(find('کبوتر').length > 100); assert.equal(find('زعفران').length, 0); assert.equal(find('').length, 250);
  assert.ok(!find('فله').some(x => x.p.slug === 'x9'));
});
test('every sample product is found by its own name and code', () => {
  for (const p of data.products) for (const t of [p.name, p.code]) assert.equal(find(t)[0]?.p.slug, p.slug, t);
});
test('best sellers and what a customer bought before', () => {
  const doc = (customer, at, ...s) => ({ type: 'out', customer, at, lines: s.map(slug => ({ slug })) });
  const docs = [doc('a', 1, 'x'), doc('b', 2, 'y'), doc('a', 3, 'y', 'z')];
  assert.equal(popular(docs)[0], 'y'); assert.deepEqual(popular(docs, { customer: 'b' }), ['y']); assert.equal(popular(docs, { customer: 'a' }).at(-1), 'x');
});
