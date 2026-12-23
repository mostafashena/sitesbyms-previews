import test from 'node:test';
import assert from 'node:assert/strict';
import { isOpen } from '../../assets/contact.js';

test('opening hours follow the clock in Tehran', () => {
  assert.equal(isOpen(new Date('2026-12-23T04:29:00Z')), false); // Wednesday 07:59
  assert.equal(isOpen(new Date('2026-12-23T04:30:00Z')), true);  // Wednesday 08:00
  assert.equal(isOpen(new Date('2026-12-23T13:30:00Z')), false); // Wednesday 17:00
  assert.equal(isOpen(new Date('2026-12-24T09:00:00Z')), true);  // Thursday 12:30
  assert.equal(isOpen(new Date('2026-12-24T09:30:00Z')), false); // Thursday 13:00
  assert.equal(isOpen(new Date('2026-12-25T08:00:00Z')), false); // Friday
});
