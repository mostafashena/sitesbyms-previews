import { test } from 'node:test';
import assert from 'node:assert/strict';
import { upgrade } from '../app/upgrade.js';
import { replay } from '../app/core.js';

const B = 50_000, u = (size, w, n) => ({ size, w, n });
test('a state of the previous version keeps its stock and turns site bags into weight', () => {
  const s = upgrade({
    docs: [{ type: 'open', wh: 'a', lines: [{ slug: 'x', units: [u(B, B, 10), u(B, 49_000, 2)], loose: 5000 }] }, { type: 'fix', wh: 'a', lines: [{ slug: 'x', units: [], loose: 0, gone: [u(B, 49_000, 1)], goneLoose: 1000 }] }],
    orders: [{ source: 'site', lines: [{ slug: 'x', size: B, n: 2, g: 2 * B, units: [u(B, B, 2)], loose: 0, opened: [] }] }], carts: [], drafts: [{ lines: [{ slug: 'x', size: B, n: 3, odd: [{ n: 1, w: 49_000 }], g: 0 }] }],
  });
  assert.deepEqual(replay(s.docs).a.x, { units: [{ size: B, n: 11, g: 549_000 }], loose: 4000 });
  assert.equal(s.orders[0].lines[0].size, 0); assert.equal(s.orders[0].lines[0].g, 2 * B); assert.deepEqual(s.orders[0].lines[0].asked, { size: B, n: 2 });
  assert.deepEqual(s.drafts[0].lines[0].parts, [149_000]);
});
