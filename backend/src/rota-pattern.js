// Pure day-level pattern-expansion math — no DB access, so it's directly
// unit-testable (see test/rota-pattern.test.js) the same way rules.js's
// pure functions are. backend/src/routes/rota.js wraps this with the DB
// reads (pattern/weeks/days rows, config cap) and calls expandPatternDays.

export function scheduledHours(start, end) {
  return Math.round(((new Date(end) - new Date(start)) / 3600000) * 100) / 100;
}

function pad2(n) { return String(n).padStart(2, '0'); }
export function toDateStr(d) { return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; }
export function toDatetimeStr(d, timeStr) { return `${toDateStr(d)} ${timeStr}`; }
// ISO weekday: Monday=1 .. Sunday=7 (JS getDay() is Sunday=0 .. Saturday=6).
export function isoWeekday(d) { const jsDay = d.getDay(); return jsDay === 0 ? 7 : jsDay; }

// Gate decision for editing/cancelling a rota_assignment (migration 030):
// a draft month, or an admin, always applies instantly. A non-admin
// manage-role edit on a PUBLISHED month must go through one-click
// approval instead. Pure predicate, no DB access, so it's directly
// unit-tested without needing a live connection.
export function rotaEditNeedsApproval(monthStatus, role) {
  return monthStatus === 'published' && role !== 'admin';
}

// daysByWeek: Map<week_number, Map<day_of_week(1-7), { duty_type_id, location_id, start_time, end_time, is_off }>>
// Returns generated rows sorted by startDatetime, plus calculatedEndDate
// (the rota_date of the last generated row, or startDate if nothing
// generates — e.g. an all-OFF pattern).
export function expandPatternDays({ cycleWeeks, daysByWeek, startDate, cycles }) {
  const start = new Date(`${startDate}T00:00:00`);
  const generated = [];

  for (let cycle = 0; cycle < cycles; cycle++) {
    for (let week = 1; week <= cycleWeeks; week++) {
      const weekOffset = cycle * cycleWeeks + (week - 1);
      // Anchor each pattern week to the Monday on/before startDate so week
      // boundaries are stable regardless of which weekday the pattern
      // actually starts on.
      const anchorMonday = new Date(start);
      anchorMonday.setDate(anchorMonday.getDate() - (isoWeekday(start) - 1));
      anchorMonday.setDate(anchorMonday.getDate() + weekOffset * 7);

      for (let wd = 1; wd <= 7; wd++) {
        const date = new Date(anchorMonday);
        date.setDate(date.getDate() + (wd - 1));
        if (date < start) continue; // pattern starting mid-week: skip days before startDate

        const dayDef = daysByWeek.get(week)?.get(wd);
        if (!dayDef || dayDef.is_off) continue;

        const startDatetime = toDatetimeStr(date, `${dayDef.start_time}`);
        let endDate = date;
        if (dayDef.end_time <= dayDef.start_time) {
          endDate = new Date(date);
          endDate.setDate(endDate.getDate() + 1);
        }
        const endDatetime = toDatetimeStr(endDate, `${dayDef.end_time}`);

        generated.push({
          rotaDate: toDateStr(date),
          startDatetime, endDatetime,
          dutyTypeId: dayDef.duty_type_id, locationId: dayDef.location_id,
          hours: scheduledHours(startDatetime, endDatetime),
          year: date.getFullYear(), month: date.getMonth() + 1,
        });
      }
    }
  }

  generated.sort((a, b) => a.startDatetime.localeCompare(b.startDatetime));
  const calculatedEndDate = generated.length ? generated[generated.length - 1].rotaDate : startDate;
  return { generated, calculatedEndDate };
}
