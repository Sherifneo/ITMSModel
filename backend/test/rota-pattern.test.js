import { test } from 'node:test';
import assert from 'node:assert/strict';
import { expandPatternDays, isoWeekday, scheduledHours, rotaEditNeedsApproval } from '../src/rota-pattern.js';

// Helper: build a daysByWeek map from a plain description, e.g.
// { 1: { 1: { start_time: '14:00:00', end_time: '02:00:00', duty_type_id: 5, location_id: null } } }
function daysMap(weeks) {
  const map = new Map();
  for (const [week, days] of Object.entries(weeks)) {
    const dayMap = new Map();
    for (const [dow, def] of Object.entries(days)) dayMap.set(Number(dow), def);
    map.set(Number(week), dayMap);
  }
  return map;
}

const EVENING = { start_time: '14:00:00', end_time: '02:00:00', duty_type_id: 1, location_id: null };
const NIGHT = { start_time: '22:00:00', end_time: '10:00:00', duty_type_id: 2, location_id: null };
const DAY = { start_time: '09:00:00', end_time: '21:00:00', duty_type_id: 3, location_id: null };
const OFF = { is_off: 1 };

test('one-week pattern, every day the same shift, one cycle', () => {
  const daysByWeek = daysMap({ 1: { 1: DAY, 2: DAY, 3: DAY, 4: DAY, 5: DAY, 6: DAY, 7: DAY } });
  const { generated, calculatedEndDate } = expandPatternDays({
    cycleWeeks: 1, daysByWeek, startDate: '2026-06-01', cycles: 1, // 2026-06-01 is a Monday
  });
  assert.equal(generated.length, 7);
  assert.equal(generated[0].rotaDate, '2026-06-01');
  assert.equal(generated[6].rotaDate, '2026-06-07');
  assert.equal(calculatedEndDate, '2026-06-07');
});

test('three-week rotating pattern with day-specific duties, one cycle', () => {
  const daysByWeek = daysMap({
    1: { 1: EVENING, 2: EVENING, 3: OFF, 4: EVENING, 5: EVENING, 6: OFF, 7: OFF },
    2: { 1: NIGHT, 2: NIGHT, 3: NIGHT, 4: OFF, 5: OFF, 6: NIGHT, 7: NIGHT },
    3: { 1: DAY, 2: DAY, 3: DAY, 4: DAY, 5: DAY, 6: OFF, 7: OFF },
  });
  const { generated } = expandPatternDays({ cycleWeeks: 3, daysByWeek, startDate: '2026-06-01', cycles: 1 });
  // Week1: 4 duty days (Mon,Tue,Thu,Fri) + Week2: 5 (Mon,Tue,Wed,Sat,Sun) + Week3: 5 (Mon-Fri) = 14
  assert.equal(generated.length, 4 + 5 + 5);
  const week1Duties = generated.filter((g) => g.rotaDate >= '2026-06-01' && g.rotaDate <= '2026-06-07');
  assert.equal(week1Duties.length, 4);
  for (const g of week1Duties) assert.equal(g.dutyTypeId, 1); // EVENING
});

test('day off generates no row', () => {
  const daysByWeek = daysMap({ 1: { 1: OFF, 2: DAY, 3: OFF, 4: OFF, 5: OFF, 6: OFF, 7: OFF } });
  const { generated } = expandPatternDays({ cycleWeeks: 1, daysByWeek, startDate: '2026-06-01', cycles: 1 });
  assert.equal(generated.length, 1);
  assert.equal(generated[0].rotaDate, '2026-06-02');
});

test('overnight shift (14:00-02:00) spans into the next calendar day, rota_date = start date', () => {
  const daysByWeek = daysMap({ 1: { 1: EVENING } });
  const { generated } = expandPatternDays({ cycleWeeks: 1, daysByWeek, startDate: '2026-06-01', cycles: 1 });
  assert.equal(generated.length, 1);
  const g = generated[0];
  assert.equal(g.rotaDate, '2026-06-01');
  assert.equal(g.startDatetime, '2026-06-01 14:00:00');
  assert.equal(g.endDatetime, '2026-06-02 02:00:00');
  assert.equal(g.hours, 12);
});

test('overnight 22:00-10:00 is a 12-hour duty', () => {
  const daysByWeek = daysMap({ 1: { 3: NIGHT } });
  const { generated } = expandPatternDays({ cycleWeeks: 1, daysByWeek, startDate: '2026-06-01', cycles: 1 });
  assert.equal(generated.length, 1);
  assert.equal(generated[0].hours, 12);
});

test('daytime (09:00-21:00) shift does not cross midnight', () => {
  const daysByWeek = daysMap({ 1: { 1: DAY } });
  const { generated } = expandPatternDays({ cycleWeeks: 1, daysByWeek, startDate: '2026-06-01', cycles: 1 });
  assert.equal(generated[0].startDatetime, '2026-06-01 09:00:00');
  assert.equal(generated[0].endDatetime, '2026-06-01 21:00:00');
  assert.equal(generated[0].hours, 12);
});

test('pattern starting mid-week skips days before startDate', () => {
  // Start on a Wednesday (2026-06-03); week 1 defines Mon-Sun, but Mon/Tue are before startDate.
  const daysByWeek = daysMap({ 1: { 1: DAY, 2: DAY, 3: DAY, 4: DAY, 5: DAY, 6: DAY, 7: DAY } });
  const { generated } = expandPatternDays({ cycleWeeks: 1, daysByWeek, startDate: '2026-06-03', cycles: 1 });
  assert.equal(generated.length, 5); // Wed-Sun
  assert.equal(generated[0].rotaDate, '2026-06-03');
});

test('pattern crosses a month boundary correctly', () => {
  const daysByWeek = daysMap({ 1: { 1: DAY, 2: DAY, 3: DAY, 4: DAY, 5: DAY, 6: DAY, 7: DAY } });
  // 2026-06-29 is a Monday; the week runs 06-29 through 07-05.
  const { generated } = expandPatternDays({ cycleWeeks: 1, daysByWeek, startDate: '2026-06-29', cycles: 1 });
  assert.equal(generated.length, 7);
  const months = new Set(generated.map((g) => `${g.year}-${g.month}`));
  assert.deepEqual([...months].sort(), ['2026-6', '2026-7']);
});

test('pattern crosses a year boundary correctly', () => {
  const daysByWeek = daysMap({ 1: { 1: DAY, 2: DAY, 3: DAY, 4: DAY, 5: DAY, 6: DAY, 7: DAY } });
  // 2026-12-28 is a Monday; the week runs into January 2027.
  const { generated } = expandPatternDays({ cycleWeeks: 1, daysByWeek, startDate: '2026-12-28', cycles: 1 });
  assert.equal(generated.length, 7);
  const years = new Set(generated.map((g) => g.year));
  assert.deepEqual([...years].sort(), [2026, 2027]);
});

test('multiple cycles repeat the full week sequence and calculate the correct end date', () => {
  const daysByWeek = daysMap({
    1: { 1: EVENING, 2: EVENING, 3: EVENING, 4: EVENING, 5: EVENING, 6: EVENING, 7: EVENING },
    2: { 1: NIGHT, 2: NIGHT, 3: NIGHT, 4: NIGHT, 5: NIGHT, 6: NIGHT, 7: NIGHT },
  });
  const { generated, calculatedEndDate } = expandPatternDays({
    cycleWeeks: 2, daysByWeek, startDate: '2026-06-01', cycles: 3, // 6 weeks total = 42 days
  });
  assert.equal(generated.length, 42);
  assert.equal(calculatedEndDate, '2026-07-12'); // 2026-06-01 + 41 days
});

test('location is preserved per generated day', () => {
  const daysByWeek = daysMap({
    1: { 1: { ...EVENING, location_id: 7 } },
  });
  const { generated } = expandPatternDays({ cycleWeeks: 1, daysByWeek, startDate: '2026-06-01', cycles: 1 });
  assert.equal(generated[0].locationId, 7);
});

test('isoWeekday: Monday=1 through Sunday=7', () => {
  assert.equal(isoWeekday(new Date('2026-06-01T00:00:00')), 1); // Monday
  assert.equal(isoWeekday(new Date('2026-06-07T00:00:00')), 7); // Sunday
});

test('scheduledHours computes fractional hours correctly', () => {
  assert.equal(scheduledHours('2026-06-01 08:00:00', '2026-06-01 16:30:00'), 8.5);
});

test('rotaEditNeedsApproval: draft month never needs approval, any role', () => {
  assert.equal(rotaEditNeedsApproval('draft', 'section_manager'), false);
  assert.equal(rotaEditNeedsApproval('draft', 'dept_head'), false);
  assert.equal(rotaEditNeedsApproval('draft', 'admin'), false);
});

test('rotaEditNeedsApproval: published month needs approval for manage roles other than admin', () => {
  assert.equal(rotaEditNeedsApproval('published', 'section_manager'), true);
  assert.equal(rotaEditNeedsApproval('published', 'dept_head'), true);
});

test('rotaEditNeedsApproval: admin is exempt even on a published month', () => {
  assert.equal(rotaEditNeedsApproval('published', 'admin'), false);
});
