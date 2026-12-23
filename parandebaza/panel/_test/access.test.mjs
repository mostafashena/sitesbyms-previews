import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allows, whsOf, sees, roleText, userProblem, roles, perms } from '../app/access-core.js';
import { searchProducts, popular } from '../app/products-core.js';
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
test('goods are found by name and weight, code, pack code and bird among 200 products', () => {
  assert.ok(data.products.length > 200);
  assert.equal(find('ارزن سفید ۵۰۰')[0].p.name, 'ارزن سفید'); assert.equal(find('ارزن سفید 500')[0].size, 500);
  assert.equal(find('102')[0].p.code, '102');
  const p = data.products[3], k = p.packs[0]; assert.deepEqual([find(k.code)[0].p.slug, find(k.code)[0].size], [p.slug, k.g]);
  assert.ok(find('کبوتر').length); assert.equal(find('زعفران').length, 0); assert.equal(find('').length, data.products.length);
});
test('best sellers and what a customer bought before', () => {
  const doc = (customer, at, ...s) => ({ type: 'out', customer, at, lines: s.map(slug => ({ slug })) });
  const docs = [doc('a', 1, 'x'), doc('b', 2, 'y'), doc('a', 3, 'y', 'z')];
  assert.equal(popular(docs)[0], 'y'); assert.deepEqual(popular(docs, { customer: 'b' }), ['y']); assert.equal(popular(docs, { customer: 'a' }).at(-1), 'x');
});
