import test from 'node:test';
import assert from 'node:assert/strict';
import { paise, inr, shift, query, rupees } from '../lib/utils.ts';
test('paise and INR avoid float rounding', () => {
  for (const x of ['0.01', '0.10', '10.12', '9999999999999.99']) assert.equal(rupees(paise(x)), x);
  assert.equal(inr('-10000001'), '−₹1,00,000.01');
  assert.equal(inr(null), '—');
});
test('reject noncanonical decimal input', () => {
  for (const x of ['', '-2', '1.004', '1e5', '1,000', '₹2', '+40', 'NaN', '00000000000000'])
    assert.throws(() => paise(x));
});
test('date ranges do not shift across leap days', () => {
  assert.equal(shift('2024-03-01', -1), '2024-02-29');
  assert.equal(query({ search: 'A&B', id: undefined }), '?search=A%26B');
});
