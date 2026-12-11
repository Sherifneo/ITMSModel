import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dateRange } from '../src/rules.js';

const req = (query) => query;

test('falls back to the default 90-day window with no params', () => {
  const r = dateRange(req({}), 't.created_at');
  assert.equal(r.mode, 'days');
  assert.equal(r.days, 90);
  assert.deepEqual(r.params, [90]);
  assert.match(r.sql, /INTERVAL \? DAY/);
});

test('honours an explicit days window within bounds', () => {
  assert.equal(dateRange(req({ days: '30' }), 't.created_at').days, 30);
  assert.equal(dateRange(req({ days: '365' }), 't.created_at').days, 365);
});

test('rejects out-of-range or junk days and uses the default', () => {
  for (const d of ['0', '-5', '400', 'abc', '']) {
    assert.equal(dateRange(req({ days: d }), 't.created_at').days, 90);
  }
});

test('uses a custom range when from/to are valid dates', () => {
  const r = dateRange(req({ from: '2026-01-01', to: '2026-03-31' }), 't.created_at');
  assert.equal(r.mode, 'custom');
  assert.equal(r.from, '2026-01-01');
  assert.equal(r.to, '2026-03-31');
  assert.deepEqual(r.params, ['2026-01-01', '2026-03-31']);
});

test('custom range end date is inclusive', () => {
  const r = dateRange(req({ from: '2026-01-01', to: '2026-01-01' }), 't.created_at');
  assert.equal(r.mode, 'custom');
  assert.match(r.sql, /DATE_ADD\(\?, INTERVAL 1 DAY\)/);
});

test('malformed or reversed ranges fall back to the rolling window', () => {
  const bad = [
    { from: '2026-01-01', to: 'nonsense' },
    { from: '01/01/2026', to: '2026-03-31' },
    { from: '2026-03-31', to: '2026-01-01' },   // reversed
    { from: '2026-02-30', to: '2026-03-31' },   // not a real calendar date
    { from: '2026-01-01' },                     // incomplete pair
  ];
  for (const q of bad) assert.equal(dateRange(req(q), 't.created_at').mode, 'days');
});

test('binds the caller-supplied column without interpolating user input', () => {
  const r = dateRange(req({ from: '2026-01-01', to: '2026-01-31' }), 'tk.created_at');
  assert.match(r.sql, /^tk\.created_at >=/);
  // Dates travel as bound params, never inlined into the SQL text.
  assert.ok(!r.sql.includes('2026-01-01'));
});
