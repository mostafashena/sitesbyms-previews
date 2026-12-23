import test from 'node:test';
import assert from 'node:assert/strict';
import { makeHolds, HOLD_MS } from '../../assets/holds.js';

const lines = [{ slug: 'foreign-millet', kind: 'pack', pack: 50_000, n: 2 }];
function shop() {
  const data = {}, box = { get: k => data[k], set: (k, v) => { data[k] = structuredClone(v); } };
  let t = 1e12;
  return { a: makeHolds(box, 'a', () => t), b: makeHolds(box, 'b', () => t), pass: ms => { t += ms; } };
}
test('a hold hides goods from others, not from its owner', () => {
  const { a, b } = shop();
  a.take(lines);
  assert.deepEqual(b.taken(), lines); assert.deepEqual(a.taken(), []);
});
test('a hold ends after 15 minutes', () => {
  const { a, b, pass } = shop();
  a.take(lines); pass(HOLD_MS - 1);
  assert.equal(b.taken().length, 1);
  pass(1);
  assert.equal(b.taken().length, 0); assert.equal(a.mine(), null);
});
test('changing the cart does not give more time', () => {
  const { a, pass } = shop();
  const { until } = a.take(lines);
  pass(60_000);
  assert.equal(a.take([]).until, until);
});
test('paid goods stay taken for everyone and the hold is gone', () => {
  const { a, b, pass } = shop();
  a.take(lines); a.sell(lines); pass(HOLD_MS * 2);
  assert.equal(a.mine(), null);
  assert.deepEqual(a.taken(), lines); assert.deepEqual(b.taken(), lines);
});
test('releasing and resetting free the goods', () => {
  const { a, b } = shop();
  a.take(lines); a.release(); assert.equal(b.taken().length, 0);
  a.sell(lines); a.reset(); assert.equal(b.taken().length, 0);
});
