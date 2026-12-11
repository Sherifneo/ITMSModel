import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../store.jsx';
import { Modal } from '../ui.jsx';
import { DEPARTMENTS, SECTIONS, deptName, sectionName } from '../data.js';
import { downloadCsv, csvFilename } from '../csv.js';
import { TrendArea, DonutChart, BarsH, StackedBars } from '../charts.jsx';

const CAN_MANAGE_ROLES = ['admin', 'dept_head', 'section_manager'];
// Rota is scoped to Nursing Services and Medical Affairs only for this
// pass — widen by editing this one list. DEPARTMENTS itself (data.js)
// stays the full org directory used by every other page.
const ROTA_DEPARTMENTS = ['ONSD', 'EMED'];
const COVERAGE_REASON_TYPES = ['ANNUAL_LEAVE', 'SICK_LEAVE', 'TRAINING', 'SECONDMENT', 'OFF_DUTY', 'TEMPORARY_REASSIGNMENT', 'OTHER'];
const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7];
const DURATION_HOURS = [4, 6, 8, 10, 12, 24];

function pad(n) { return String(n).padStart(2, '0'); }
// rota_date is always a duty's START date (the DB column's own
// convention — many other features key off it). For per-day hour
// totals specifically (Rota Summary, BI staffing trend), an overnight
// duty spanning midnight should show its hours split across the two
// calendar days it actually touches, not all attributed to the start
// day. Returns [{ date: 'YYYY-MM-DD', hours }, ...] — one entry per day
// the span overlaps, each entry's hours proportional to how much of
// that day the duty covers.
function splitHoursByDay(startDatetime, endDatetime) {
  const start = new Date(startDatetime);
  const end = new Date(endDatetime);
  const out = [];
  let cursor = start;
  while (cursor < end) {
    const dayEnd = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + 1);
    const segmentEnd = end < dayEnd ? end : dayEnd;
    const hours = (segmentEnd - cursor) / 3600000;
    out.push({ date: `${cursor.getFullYear()}-${pad(cursor.getMonth() + 1)}-${pad(cursor.getDate())}`, hours });
    cursor = segmentEnd;
  }
  return out;
}
// Adds `hours` to a "HH:MM" time-of-day, wrapping past midnight. Returns
// { time: "HH:MM", crossesMidnight: bool } — the caller advances the
// calendar date itself when crossesMidnight is true, using the same
// UTC-safe date-part arithmetic as the rest of this file (never
// new Date()/toISOString(), which shift by a day outside UTC).
function addHoursToTime(startTime, hours) {
  const [h, m] = startTime.split(':').map(Number);
  const totalMinutes = h * 60 + m + hours * 60;
  const wrapped = ((totalMinutes % 1440) + 1440) % 1440;
  const crossesMidnight = totalMinutes >= 1440;
  return { time: `${pad(Math.floor(wrapped / 60))}:${pad(wrapped % 60)}`, crossesMidnight };
}
function addDaysToDateStr(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + days));
  return `${next.getUTCFullYear()}-${pad(next.getUTCMonth() + 1)}-${pad(next.getUTCDate())}`;
}

/* ------------------------------- allocation ------------------------------ */
function AllocationModal({ rotaMonthId, dutyTypes, locations, employees, selectedEmployees, defaultDate, onClose, onSaved }) {
  const { tr, bulkCreateRotaAssignments } = useStore();
  const [dutyTypeId, setDutyTypeId] = useState(dutyTypes[0]?.id || '');
  const dt = dutyTypes.find((d) => d.id === Number(dutyTypeId));
  const [startTime, setStartTime] = useState(dt?.default_start_time?.slice(0, 5) || '08:00');
  const [endTime, setEndTime] = useState(dt?.default_end_time?.slice(0, 5) || '16:00');
  const [duration, setDuration] = useState('custom');
  const [locationId, setLocationId] = useState('');
  const [notes, setNotes] = useState('');
  const [isCoverage, setIsCoverage] = useState(false);
  const [coversPersonnelNumber, setCoversPersonnelNumber] = useState('');
  const [coverageReasonType, setCoverageReasonType] = useState('');
  const [coverageReason, setCoverageReason] = useState('');
  const [coverageNotes, setCoverageNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async () => {
    setBusy(true); setErr('');
    try {
      const startDatetime = `${defaultDate}T${startTime}:00`;
      // Overnight duty: end time earlier than start time means it crosses
      // midnight. Advance the calendar date with plain string/number math
      // (never new Date(...)/toISOString(), which convert through the
      // browser's local timezone and silently shift the date by a day
      // whenever local time isn't UTC, e.g. UTC+3 Saudi time).
      let endDatetime = `${defaultDate}T${endTime}:00`;
      if (endTime <= startTime) {
        endDatetime = `${addDaysToDateStr(defaultDate, 1)}T${endTime}:00`;
      }
      await bulkCreateRotaAssignments({
        rotaMonthId, personnelNumbers: selectedEmployees, dutyTypeId: Number(dutyTypeId),
        locationId: locationId ? Number(locationId) : undefined, startDatetime, endDatetime, notes,
        isCoverage: isCoverage || undefined,
        coversPersonnelNumber: isCoverage ? coversPersonnelNumber : undefined,
        coverageReasonType: isCoverage ? (coverageReasonType || undefined) : undefined,
        coverageReason: isCoverage ? coverageReason : undefined,
        coverageNotes: isCoverage ? coverageNotes : undefined,
      });
      onSaved();
    } catch (ex) { setErr(ex.message); setBusy(false); }
  };

  return (
    <Modal title={tr('allocateDuty')} sub={`${selectedEmployees.length} ${tr('employeesWord')} · ${defaultDate}`} onClose={onClose}>
      <label className="fld">{tr('dutyType')}</label>
      <select className="select" value={dutyTypeId} onChange={(e) => setDutyTypeId(e.target.value)}>
        {dutyTypes.map((d) => <option key={d.id} value={d.id}>{d.name_en}</option>)}
      </select>
      <div className="grid2b" style={{ marginTop: 0 }}>
        <div>
          <label className="fld">{tr('startTime')}</label>
          <input className="input" type="time" value={startTime}
            onChange={(e) => {
              setStartTime(e.target.value);
              if (duration !== 'custom') setEndTime(addHoursToTime(e.target.value, Number(duration)).time);
            }} />
        </div>
        <div>
          <label className="fld">{tr('duration')}</label>
          <select className="select" value={duration}
            onChange={(e) => {
              setDuration(e.target.value);
              if (e.target.value !== 'custom') setEndTime(addHoursToTime(startTime, Number(e.target.value)).time);
            }}>
            {DURATION_HOURS.map((h) => <option key={h} value={h}>{h}{tr('hours')}</option>)}
            <option value="custom">{tr('custom')}</option>
          </select>
        </div>
      </div>
      <label className="fld">{tr('endTime')}</label>
      <input className="input" type="time" value={endTime}
        onChange={(e) => { setEndTime(e.target.value); setDuration('custom'); }} />
      <label className="fld">{tr('location')}</label>
      <select className="select" value={locationId} onChange={(e) => setLocationId(e.target.value)}>
        <option value="">—</option>
        {locations.map((l) => <option key={l.id} value={l.id}>{l.name_en}</option>)}
      </select>
      <label className="fld">{tr('notes')}</label>
      <input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />

      <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 14, cursor: 'pointer' }}>
        <input type="checkbox" checked={isCoverage} onChange={(e) => setIsCoverage(e.target.checked)} />
        🩺 {tr('coverageDuty')}
      </label>
      {isCoverage && (
        <div className="callout warn" style={{ flexDirection: 'column', alignItems: 'stretch', marginTop: 10 }}>
          <label className="fld" style={{ marginTop: 0 }}>{tr('coveringFor')}</label>
          <select className="select" value={coversPersonnelNumber} onChange={(e) => setCoversPersonnelNumber(e.target.value)}>
            <option value="">—</option>
            {employees.map((e) => <option key={e.personnel_number} value={e.personnel_number}>{e.name_english}</option>)}
          </select>
          <label className="fld">{tr('coverageReasonType')}</label>
          <select className="select" value={coverageReasonType} onChange={(e) => setCoverageReasonType(e.target.value)}>
            <option value="">—</option>
            {COVERAGE_REASON_TYPES.map((r) => <option key={r} value={r}>{tr(`coverageReason_${r}`)}</option>)}
          </select>
          <label className="fld">{tr('coverageReason')}</label>
          <input className="input" value={coverageReason} onChange={(e) => setCoverageReason(e.target.value)} />
          <label className="fld">{tr('coverageNotes')}</label>
          <textarea className="input" rows={2} value={coverageNotes} onChange={(e) => setCoverageNotes(e.target.value)} />
        </div>
      )}

      {err && <div className="hint" style={{ color: 'var(--danger)', marginTop: 8 }}>{err}</div>}
      <div className="modal-actions">
        <button className="btn" onClick={onClose} disabled={busy}>{tr('cancel')}</button>
        <button className="btn primary" disabled={busy || !dutyTypeId || (isCoverage && !coversPersonnelNumber)} onClick={submit}>
          {busy ? '…' : tr('save')}
        </button>
      </div>
    </Modal>
  );
}

/* ---------------------------- assign date picker ---------------------------- */
// Explicit "Assign Duty" button + calendar-picker modal, replacing the
// old bare inline <input type="date"> (no clear call-to-action) — picking
// a date here hands off into the existing AllocationModal flow exactly
// as before, just reached through an unambiguous button + modal.
function AssignDateModal({ selectedCount, year, month, days, onClose, onPick }) {
  const { tr } = useStore();
  const [date, setDate] = useState('');
  return (
    <Modal title={tr('assignDuty')} sub={`${selectedCount} ${tr('employeesWord')}`} onClose={onClose}>
      <label className="fld">{tr('pickDate')}</label>
      <input className="input" type="date" autoFocus value={date}
        min={`${year}-${pad(month)}-01`} max={`${year}-${pad(month)}-${pad(days.length)}`}
        onChange={(e) => setDate(e.target.value)} />
      <div className="modal-actions">
        <button className="btn" onClick={onClose}>{tr('cancel')}</button>
        <button className="btn primary" disabled={!date} onClick={() => onPick(date)}>{tr('save')}</button>
      </div>
    </Modal>
  );
}

/* --------------------------------- pattern -------------------------------- */
function ApplyPatternModal({ patterns, selectedEmployees, preselectedPatternId, onClose, onSaved }) {
  const { tr, previewRotaPattern, applyRotaPattern } = useStore();
  const [patternId, setPatternId] = useState(preselectedPatternId || patterns[0]?.id || '');
  const [startDate, setStartDate] = useState('');
  const [cycles, setCycles] = useState(4);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    setPreview(null);
    if (!patternId || !startDate || !cycles || selectedEmployees.length === 0) return;
    let live = true;
    previewRotaPattern(patternId, { personnelNumbers: selectedEmployees, startDate, cycles: Number(cycles) })
      .then((r) => { if (live) setPreview(r); })
      .catch((ex) => { if (live) setErr(ex.message); });
    return () => { live = false; };
  }, [patternId, startDate, cycles, selectedEmployees]);

  const apply = async () => {
    setBusy(true); setErr('');
    try {
      await applyRotaPattern(patternId, { personnelNumbers: selectedEmployees, startDate, cycles: Number(cycles) });
      onSaved();
    } catch (ex) { setErr(ex.message); setBusy(false); }
  };

  const hasConflicts = preview?.conflicts?.length > 0;

  return (
    <Modal title={tr('applyPattern')} sub={`${selectedEmployees.length} ${tr('employeesWord')}`} onClose={onClose}>
      <label className="fld">{tr('patternName')}</label>
      <select className="select" value={patternId} onChange={(e) => setPatternId(e.target.value)}>
        {patterns.map((p) => <option key={p.id} value={p.id}>{p.name_en}</option>)}
      </select>
      <div className="grid2b" style={{ marginTop: 0 }}>
        <div>
          <label className="fld">{tr('startDate')}</label>
          <input className="input" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </div>
        <div>
          <label className="fld">{tr('cycles')}</label>
          <input className="input" type="number" min="1" value={cycles} onChange={(e) => setCycles(e.target.value)} />
        </div>
      </div>

      {preview && (
        <div className="panel glass" style={{ padding: 14, marginTop: 12, borderColor: hasConflicts ? 'var(--danger)' : undefined }}>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <b>👁️ {tr('patternPreview')}</b>
          </div>
          <div className="row" style={{ gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
            <span className="ktag">{tr('calculatedEnd')}: {preview.calculatedEndDate}</span>
            <span className="ktag">{tr('generatedDuties')}: {preview.generatedDutyCount}</span>
          </div>
          {hasConflicts ? (
            <div className="callout" style={{ marginTop: 10, background: 'rgba(255, 69, 58, 0.1)', border: '1px solid var(--danger)' }}>
              <span className="c-icon">⚠️</span>
              <div>
                <b style={{ color: 'var(--danger)' }}>{tr('conflicts')}: {preview.conflicts.length}</b>
                <ul style={{ margin: '6px 0 0', paddingInlineStart: 18 }}>
                  {preview.conflicts.slice(0, 8).map((c, i) => (
                    <li key={i} style={{ fontSize: 12 }}>{c.personnelNumber} — {c.rotaDate}</li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            preview.sampleDays?.length > 0 && (
              <ul style={{ margin: '10px 0 0', paddingInlineStart: 18 }}>
                {preview.sampleDays.slice(0, 5).map((d, i) => (
                  <li key={i} style={{ fontSize: 12 }}>{d.rotaDate} — {d.startDatetime.slice(11, 16)}–{d.endDatetime.slice(11, 16)}</li>
                ))}
              </ul>
            )
          )}
        </div>
      )}

      {err && <div className="hint" style={{ color: 'var(--danger)', marginTop: 8 }}>{err}</div>}
      <div className="modal-actions">
        <button className="btn" onClick={onClose} disabled={busy}>{tr('cancel')}</button>
        <button className="btn primary" disabled={busy || !preview || hasConflicts} onClick={apply}>
          {busy ? '…' : tr('applyPattern')}
        </button>
      </div>
    </Modal>
  );
}

/* ------------------------------- duty detail ------------------------------ */
function DutyDetailModal({ assignment, dutyType, canManage, onClose, onRemove }) {
  const { tr, lang } = useStore();
  const [busy, setBusy] = useState(false);
  return (
    <Modal title={dutyType?.name_en || tr('dutyType')} onClose={onClose}>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
        {!!assignment.is_coverage && <span className="badge sla-risk">🩺 {tr('coverageDuty')}</span>}
        {!!assignment.is_manual_override && <span className="badge st_new">✎ {tr('manualOverride')}</span>}
        {assignment.pattern_assignment_id && <span className="badge st_new">🔁 {tr('patternSource')}</span>}
      </div>
      <div style={{ fontSize: 13, lineHeight: 1.9 }}>
        <div><b>📅 {tr('rotaDate')}:</b> {assignment.rota_date?.slice(0, 10)}</div>
        <div><b>🕐 {tr('startTime')}:</b> {assignment.start_datetime?.slice(11, 16)}</div>
        <div><b>🕐 {tr('endTime')}:</b> {assignment.end_datetime?.slice(11, 16)}</div>
        <div><b>⏱️ {tr('hours')}:</b> {assignment.scheduled_hours}</div>
        {!!assignment.is_coverage && (
          <>
            <div><b>🩺 {tr('coveringFor')}:</b> {(lang === 'ar' ? assignment.covers_name_ar : assignment.covers_name_en) || assignment.covers_personnel_number}</div>
            {assignment.coverage_reason_type && <div><b>{tr('coverageReasonType')}:</b> {tr(`coverageReason_${assignment.coverage_reason_type}`)}</div>}
            {assignment.coverage_reason && <div><b>{tr('coverageReason')}:</b> {assignment.coverage_reason}</div>}
          </>
        )}
      </div>
      <div className="modal-actions">
        <button className="btn" onClick={onClose}>{tr('close')}</button>
        {canManage && (
          <button className="btn" style={{ color: 'var(--danger)' }} disabled={busy}
            onClick={async () => { setBusy(true); await onRemove(assignment); setBusy(false); onClose(); }}>
            {busy ? '…' : `✕ ${tr('cancel')}`}
          </button>
        )}
      </div>
    </Modal>
  );
}

/* -------------------------------- patterns tab ----------------------------- */
const WEEKDAY_LABELS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

function PatternsPanel({ patterns, canManage, selectedCount, onApply, onApplyPattern }) {
  const { tr } = useStore();
  return (
    <div className="panel glass" style={{ padding: 16, marginBottom: 16 }}>
      <div className="panel-head">
        <h3>🔁 {tr('rotaPatterns')}</h3>
        <span style={{ flex: 1 }} />
        {canManage && (
          <button className="btn sm primary" disabled={selectedCount === 0 || patterns.length === 0} onClick={onApply}>
            ⚡ {tr('applyToSelected')}
          </button>
        )}
      </div>
      {patterns.length === 0 ? (
        <div className="empty" style={{ marginTop: 4 }}>{tr('noData')}</div>
      ) : (
        <div className="cards" style={{ marginTop: 4 }}>
          {patterns.map((p) => (
            <div key={p.id} className="rota-pattern-card">
              <div className="rp-name">{p.name_en}</div>
              <div className="hint" style={{ marginTop: 2 }}>{p.cycle_weeks} {tr('week')}</div>
              <div className="rp-week-strip">
                {(p.weeks || []).map((w) => (
                  <div key={w.id} className="rp-week">
                    <span className="rp-week-label">W{w.week_number}</span>
                    <div className="rp-days">
                      {WEEKDAYS.map((wd) => {
                        const day = (w.days || []).find((d) => d.day_of_week === wd);
                        const dutyOn = day && !day.is_off;
                        return (
                          <span key={wd} className="rp-day"
                            title={dutyOn ? `${tr(WEEKDAY_LABELS[wd - 1])}: ${day.start_time?.slice(0, 5)}–${day.end_time?.slice(0, 5)}` : `${tr(WEEKDAY_LABELS[wd - 1])}: ${tr('off')}`}
                            style={{ background: dutyOn ? 'var(--accent)' : 'var(--hairline-strong)' }} />
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
              {canManage && (
                selectedCount > 0 ? (
                  <button className="btn sm primary" style={{ marginTop: 10, width: '100%' }} onClick={() => onApplyPattern(p.id)}>
                    📅 {tr('applyPattern')}
                  </button>
                ) : (
                  <div className="hint" style={{ marginTop: 10 }}>{tr('selectEmployeesFirst')}</div>
                )
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* --------------------------------- coverage -------------------------------- */
// Standalone Coverage Dashboard tab — the Grid tab's old inline
// collapsible panel was removed (duplicate of this dedicated view).
function CoverageSummary({ deptCode }) {
  const { tr, lang, getRotaCoverage } = useStore();
  const [from, setFrom] = useState(() => defaultRangeFrom(30));
  const [to, setTo] = useState(todayStr);
  const [rows, setRows] = useState([]);
  useEffect(() => {
    getRotaCoverage({ deptCode, from, to }).then((r) => setRows(r.coverage)).catch(() => setRows([]));
  }, [deptCode, from, to]);

  const byReason = useMemo(() => {
    const m = new Map();
    for (const r of rows) m.set(r.coverage_reason_type, (m.get(r.coverage_reason_type) || 0) + 1);
    return m;
  }, [rows]);

  return (
    <div className="panel glass" style={{ padding: 16, marginBottom: 16 }}>
      <div className="panel-head">
        <h3 style={{ margin: 0 }}>🩺 {tr('coverageDashboard')}</h3>
        {rows.length > 0 && <span className="badge st_new">{rows.length}</span>}
      </div>
      <div className="row" style={{ gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
        <input className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} style={{ maxWidth: 160 }} />
        <span className="muted">→</span>
        <input className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} style={{ maxWidth: 160 }} />
      </div>
      {rows.length === 0 ? <div className="empty" style={{ marginTop: 14 }}>{tr('noCoverageDuties')}</div> : (
        <div style={{ marginTop: 14 }}>
          <div className="row" style={{ flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
            {[...byReason.entries()].map(([k, v]) => (
              <span key={k} className="ktag">{tr(`coverageReason_${k}`)}: {v}</span>
            ))}
          </div>
          <table className="tbl">
            <thead><tr><th>{tr('rotaDate')}</th><th>{tr('employee')}</th><th>{tr('coveringFor')}</th><th>{tr('coverageReasonType')}</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} style={{ cursor: 'default' }}>
                  <td>{r.rota_date?.slice(0, 10)}</td>
                  <td>{lang === 'ar' ? r.covering_name_ar : r.covering_name_en}</td>
                  <td>{lang === 'ar' ? r.covered_name_ar : r.covered_name_en}</td>
                  <td>{r.coverage_reason_type ? <span className="badge st_new">{tr(`coverageReason_${r.coverage_reason_type}`)}</span> : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* ------------------------------ rota report -------------------------------- */
function defaultRangeFrom(days) {
  const d = new Date(); d.setDate(d.getDate() - days);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// Shared date-range fetch used by both the Rota Report table and the BI
// Dashboard's charts, so the two views can never disagree about what
// "the selected range" means.
function useRotaReportRange(deptCode) {
  const { getRotaReport } = useStore();
  const [from, setFrom] = useState(() => defaultRangeFrom(30));
  const [to, setTo] = useState(todayStr);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let live = true;
    setLoading(true);
    getRotaReport({ deptCode, from, to }).then((r) => { if (live) { setRows(r.rows); setLoading(false); } })
      .catch(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [deptCode, from, to]);

  return { from, setFrom, to, setTo, rows, loading };
}

function RotaReport({ deptCode: initialDeptCode, canManage }) {
  const { tr, lang } = useStore();
  const [deptCode, setDeptCode] = useState(initialDeptCode);
  useEffect(() => { setDeptCode(initialDeptCode); }, [initialDeptCode]);
  const [query, setQuery] = useState('');
  const [empFilter, setEmpFilter] = useState('');
  const { from, setFrom, to, setTo, rows, loading } = useRotaReportRange(deptCode);

  const named = useMemo(() => rows.map((r) => ({
    ...r,
    empName: lang === 'ar' ? r.name_arabic : r.name_english,
    dutyName: lang === 'ar' ? r.duty_type_name_ar : r.duty_type_name_en,
    locName: r.location_name_en ? (lang === 'ar' ? r.location_name_ar : r.location_name_en) : '—',
  })), [rows, lang]);

  // Distinct employees present in this range, for the picker — sourced
  // from the report rows themselves rather than a separate call, so the
  // list always matches what's actually in scope.
  const employeeOptions = useMemo(() => {
    const byPn = new Map();
    for (const r of named) if (!byPn.has(r.personnel_number)) byPn.set(r.personnel_number, r.empName);
    return [...byPn.entries()].map(([pn, name]) => ({ pn, name })).sort((a, b) => a.name.localeCompare(b.name));
  }, [named]);

  const filtered = useMemo(() => {
    let list = named;
    if (empFilter) list = list.filter((r) => r.personnel_number === empFilter);
    const q = query.trim().toLowerCase();
    if (q) list = list.filter((r) => [r.empName, r.dutyName, r.locName, r.rota_date].some((v) => String(v).toLowerCase().includes(q)));
    return list;
  }, [named, empFilter, query]);

  const selectedEmpTotalHours = useMemo(() => {
    if (!empFilter) return null;
    return Math.round(filtered.reduce((s, r) => s + Number(r.scheduled_hours || 0), 0) * 100) / 100;
  }, [filtered, empFilter]);

  return (
    <div>
      <div className="panel glass" style={{ padding: 0 }}>
        <div className="row" style={{ padding: '14px 16px', gap: 8, flexWrap: 'wrap' }}>
          <select className="select" value={deptCode} onChange={(e) => setDeptCode(e.target.value)} style={{ maxWidth: 220 }}>
            {DEPARTMENTS.filter((d) => ROTA_DEPARTMENTS.includes(d.code)).map((d) => (
              <option key={d.code} value={d.code}>{deptName(d.code, lang)}</option>
            ))}
          </select>
          <input className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} style={{ maxWidth: 160 }} />
          <span className="muted">→</span>
          <input className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} style={{ maxWidth: 160 }} />
          <select className="select" value={empFilter} onChange={(e) => setEmpFilter(e.target.value)} style={{ maxWidth: 220 }}>
            <option value="">{tr('allEmployees')}</option>
            {employeeOptions.map((e) => <option key={e.pn} value={e.pn}>{e.name}</option>)}
          </select>
          <input className="input" type="search" value={query} placeholder={tr('search')}
            onChange={(e) => setQuery(e.target.value)} style={{ flex: 1, minWidth: 160 }} />
          <button className="btn sm ghost" title={tr('exportCsv')} disabled={!filtered.length}
            onClick={() => downloadCsv(csvFilename(`sbahc-rota-${deptCode}-${from}-to-${to}`), [
              [tr('employee'), tr('rotaDate'), tr('dutyType'), tr('startTime'), tr('endTime'), tr('hours'), tr('location'), tr('coverageDuty')],
              ...filtered.map((r) => [
                r.empName, r.rota_date?.slice(0, 10), r.dutyName,
                r.start_datetime?.slice(11, 16), r.end_datetime?.slice(11, 16), r.scheduled_hours, r.locName,
                r.is_coverage ? tr('yes') : tr('no'),
              ]),
            ])}>⬇</button>
        </div>

        {empFilter && selectedEmpTotalHours != null && (
          <div className="callout" style={{ margin: '0 16px 14px' }}>
            <span className="c-icon">⏱️</span>
            <div>
              <b>{employeeOptions.find((e) => e.pn === empFilter)?.name}</b> — {tr('totalScheduledHours')}: <b>{selectedEmpTotalHours}</b>
              <span className="muted"> ({filtered.length} {tr('totalAssignments').toLowerCase()}, {from} → {to})</span>
            </div>
          </div>
        )}

        <table className="tbl">
          <thead>
            <tr>
              <th>{tr('employee')}</th><th>{tr('rotaDate')}</th><th>{tr('dutyType')}</th>
              <th>{tr('startTime')}</th><th>{tr('endTime')}</th><th>{tr('hours')}</th>
              <th>{tr('location')}</th><th></th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={8} className="empty">…</td></tr>}
            {!loading && filtered.length === 0 && <tr><td colSpan={8} className="empty">{tr('noData')}</td></tr>}
            {!loading && filtered.map((r) => (
              <tr key={r.id} style={{ cursor: 'default' }}>
                <td><b>{r.empName}</b></td>
                <td>{r.rota_date?.slice(0, 10)}</td>
                <td>{r.dutyName}</td>
                <td>{r.start_datetime?.slice(11, 16)}</td>
                <td>{r.end_datetime?.slice(11, 16)}</td>
                <td>{r.scheduled_hours}</td>
                <td className="muted">{r.locName}</td>
                <td>{!!r.is_coverage && <span className="badge sla-risk">🩺 {tr('coverageDuty')}</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* --------------------------- rota summary report ---------------------------- */
// Employee x day-of-range matrix: one column per calendar day in the
// selected range, each cell the SUM of that employee's scheduled hours
// that day (multiple duties on the same day collapse into one number),
// plus a Total column. Distinct from RotaReport (a flat per-duty table)
// — this is a totals-first view for management ("who worked how many
// hours on which day"), not a duty-by-duty audit log.
function RotaSummaryReport({ deptCode: initialDeptCode }) {
  const { tr, lang } = useStore();
  const [deptCode, setDeptCode] = useState(initialDeptCode);
  useEffect(() => { setDeptCode(initialDeptCode); }, [initialDeptCode]);
  const { from, setFrom, to, setTo, rows, loading } = useRotaReportRange(deptCode);
  const [query, setQuery] = useState('');
  const scrollRef = useRef(null);

  const dayColumns = useMemo(() => {
    if (!from || !to) return [];
    const cols = [];
    const [fy, fm, fd] = from.split('-').map(Number);
    const [ty, tm, td] = to.split('-').map(Number);
    const start = Date.UTC(fy, fm - 1, fd);
    const end = Date.UTC(ty, tm - 1, td);
    if (end < start) return [];
    // A day-per-column grid stops being readable well past a few months;
    // cap at 186 days (~6 months) rather than silently rendering an
    // enormous table for an accidentally huge range.
    for (let t = start; t <= end && cols.length < 186; t += 86400000) {
      const d = new Date(t);
      cols.push(`${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`);
    }
    return cols;
  }, [from, to]);

  const matrix = useMemo(() => {
    const byEmp = new Map();
    for (const r of rows) {
      const pn = r.personnel_number;
      if (!byEmp.has(pn)) {
        byEmp.set(pn, { pn, name: lang === 'ar' ? r.name_arabic : r.name_english, byDay: new Map(), total: 0 });
      }
      const entry = byEmp.get(pn);
      // Overnight duties split proportionally across the calendar days
      // they actually span, rather than the DB's rota_date (start-day-
      // only) attributing all their hours to a single column.
      for (const { date, hours } of splitHoursByDay(r.start_datetime, r.end_datetime)) {
        entry.byDay.set(date, (entry.byDay.get(date) || 0) + hours);
        entry.total += hours;
      }
    }
    return [...byEmp.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [rows, lang]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return matrix;
    return matrix.filter((e) => e.name.toLowerCase().includes(q));
  }, [matrix, query]);

  const grandTotal = useMemo(() => Math.round(filtered.reduce((s, e) => s + e.total, 0) * 100) / 100, [filtered]);

  return (
    <div className="panel glass" style={{ padding: 0 }}>
      <div className="row" style={{ padding: '14px 16px', gap: 8, flexWrap: 'wrap' }}>
        <select className="select" value={deptCode} onChange={(e) => setDeptCode(e.target.value)} style={{ maxWidth: 220 }}>
          {DEPARTMENTS.filter((d) => ROTA_DEPARTMENTS.includes(d.code)).map((d) => (
            <option key={d.code} value={d.code}>{deptName(d.code, lang)}</option>
          ))}
        </select>
        <input className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} style={{ maxWidth: 160 }} />
        <span className="muted">→</span>
        <input className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} style={{ maxWidth: 160 }} />
        <input className="input" type="search" value={query} placeholder={tr('search')}
          onChange={(e) => setQuery(e.target.value)} style={{ flex: 1, minWidth: 160 }} />
        <span className="ktag">{tr('totalScheduledHours')}: {grandTotal}</span>
        <button className="btn sm ghost" title={tr('exportCsv')} disabled={!filtered.length}
          onClick={() => downloadCsv(csvFilename(`sbahc-rota-summary-${deptCode}-${from}-to-${to}`), [
            [tr('employee'), ...dayColumns.map((d) => d.slice(5)), tr('total')],
            ...filtered.map((e) => [
              e.name, ...dayColumns.map((d) => (e.byDay.get(d) ? Math.round(e.byDay.get(d) * 100) / 100 : '')), Math.round(e.total * 100) / 100,
            ]),
          ])}>⬇</button>
      </div>
      <div className="row" style={{ padding: '0 16px 10px', gap: 8, alignItems: 'center' }}>
        <span className="hint" style={{ margin: 0 }}>{tr('scrollHint')}</span>
        <span style={{ flex: 1 }} />
        <button className="btn sm ghost" title={tr('scrollToStart')} onClick={() => scrollRef.current?.scrollTo({ left: 0, behavior: 'smooth' })}>⏮</button>
        <button className="btn sm ghost" onClick={() => scrollRef.current?.scrollBy({ left: -(scrollRef.current.clientWidth * 0.85), behavior: 'smooth' })}>‹</button>
        <button className="btn sm ghost" onClick={() => scrollRef.current?.scrollBy({ left: scrollRef.current.clientWidth * 0.85, behavior: 'smooth' })}>›</button>
        <button className="btn sm ghost" title={tr('scrollToEnd')} onClick={() => scrollRef.current?.scrollTo({ left: scrollRef.current.scrollWidth, behavior: 'smooth' })}>⏭</button>
      </div>
      <div ref={scrollRef} style={{ overflowX: 'auto' }} className="rota-grid-wrap">
        <table className="tbl" style={{ minWidth: 900 }}>
          <thead>
            <tr>
              <th style={{ position: 'sticky', insetInlineStart: 0, background: 'var(--glass-strong)', zIndex: 2 }}>{tr('employee')}</th>
              {dayColumns.map((d) => <th key={d} style={{ minWidth: 40, textAlign: 'center' }}>{d.slice(5)}</th>)}
              <th style={{ position: 'sticky', insetInlineEnd: 0, background: 'var(--glass-strong)', zIndex: 2, textAlign: 'center' }}>{tr('total')}</th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={dayColumns.length + 2} className="empty">…</td></tr>}
            {!loading && filtered.length === 0 && <tr><td colSpan={dayColumns.length + 2} className="empty">{tr('noData')}</td></tr>}
            {!loading && filtered.map((e) => (
              <tr key={e.pn}>
                <td style={{ position: 'sticky', insetInlineStart: 0, background: 'var(--glass-strong)', zIndex: 1 }}>
                  <b style={{ fontSize: 12.5 }}>{e.name}</b>
                </td>
                {dayColumns.map((d) => {
                  const h = e.byDay.get(d);
                  return <td key={d} style={{ textAlign: 'center', fontSize: 12 }}>{h ? Math.round(h * 100) / 100 : ''}</td>;
                })}
                <td style={{ position: 'sticky', insetInlineEnd: 0, background: 'var(--glass-strong)', textAlign: 'center', fontWeight: 800 }}>
                  {Math.round(e.total * 100) / 100}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ------------------------------- BI dashboard ------------------------------- */
function RotaBiDashboard({ deptCode: initialDeptCode }) {
  const { tr, lang } = useStore();
  const [deptCode, setDeptCode] = useState(initialDeptCode);
  useEffect(() => { setDeptCode(initialDeptCode); }, [initialDeptCode]);
  const { from, setFrom, to, setTo, rows, loading } = useRotaReportRange(deptCode);

  const staffingTrend = useMemo(() => {
    const byDate = new Map();
    for (const r of rows) {
      // Overnight duties split proportionally across the days they span
      // (see splitHoursByDay) rather than all hours landing on rota_date.
      for (const { date, hours } of splitHoursByDay(r.start_datetime, r.end_datetime)) {
        if (!byDate.has(date)) byDate.set(date, { hours: 0, count: 0 });
        byDate.get(date).hours += hours;
        byDate.get(date).count += 1;
      }
    }
    return [...byDate.entries()].sort(([a], [b]) => a.localeCompare(b))
      .map(([label, v]) => ({ label: label.slice(5), value: Math.round(v.hours) }));
  }, [rows]);

  const dutyTypeMix = useMemo(() => {
    const byType = new Map();
    for (const r of rows) {
      const key = r.duty_type_id;
      if (!byType.has(key)) byType.set(key, { label: lang === 'ar' ? r.duty_type_name_ar : r.duty_type_name_en, value: 0, color: r.duty_type_color });
      byType.get(key).value += 1;
    }
    return [...byType.values()];
  }, [rows, lang]);

  const perEmployeeHours = useMemo(() => {
    const byEmp = new Map();
    for (const r of rows) {
      const key = r.personnel_number;
      const name = lang === 'ar' ? r.name_arabic : r.name_english;
      if (!byEmp.has(key)) byEmp.set(key, { label: name, value: 0 });
      byEmp.get(key).value += Number(r.scheduled_hours || 0);
    }
    return [...byEmp.values()].sort((a, b) => b.value - a.value).slice(0, 10)
      .map((r) => ({ ...r, value: Math.round(r.value) }));
  }, [rows, lang]);

  const coverageTrend = useMemo(() => {
    const byDate = new Map();
    for (const r of rows) {
      if (!r.is_coverage) continue;
      const d = r.rota_date?.slice(0, 10);
      if (!byDate.has(d)) byDate.set(d, 0);
      byDate.set(d, byDate.get(d) + 1);
    }
    return [...byDate.entries()].sort(([a], [b]) => a.localeCompare(b))
      .map(([label, value]) => ({ label: label.slice(5), value }));
  }, [rows]);

  // Staffing adequacy: average duties/day vs. distinct employees active in
  // range — a rough coverage-ratio signal for management, not a precise
  // staffing-policy calculation.
  const adequacy = useMemo(() => {
    if (!rows.length) return null;
    const distinctEmployees = new Set(rows.map((r) => r.personnel_number)).size;
    const distinctDays = new Set(rows.map((r) => r.rota_date?.slice(0, 10))).size || 1;
    const avgDutiesPerDay = rows.length / distinctDays;
    return { distinctEmployees, distinctDays, avgDutiesPerDay: Math.round(avgDutiesPerDay * 10) / 10, totalHours: Math.round(rows.reduce((s, r) => s + Number(r.scheduled_hours || 0), 0)) };
  }, [rows]);

  return (
    <div>
      <div className="panel glass rota-hero" style={{ marginBottom: 16 }}>
        <div className="rota-hero-glyph">📉</div>
        <div className="rota-hero-text" style={{ flex: 1 }}>
          <h1>{tr('rotaBiDashboard')}</h1>
          <div className="hint">{tr('biDashboardHint')}</div>
        </div>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <select className="select" value={deptCode} onChange={(e) => setDeptCode(e.target.value)} style={{ maxWidth: 200 }}>
            {DEPARTMENTS.filter((d) => ROTA_DEPARTMENTS.includes(d.code)).map((d) => (
              <option key={d.code} value={d.code}>{deptName(d.code, lang)}</option>
            ))}
          </select>
          <input className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} style={{ maxWidth: 160 }} />
          <span className="muted">→</span>
          <input className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} style={{ maxWidth: 160 }} />
        </div>
      </div>

      {loading ? (
        <div className="panel glass"><div className="empty">…</div></div>
      ) : !rows.length ? (
        <div className="panel glass"><div className="empty">{tr('noData')}</div></div>
      ) : (
        <>
          {adequacy && (
            <div className="cards kpi-row" style={{ marginBottom: 18 }}>
              <div className="rota-stat-tile rota-stat-blue">
                <div className="rst-icon">👥</div>
                <div className="rst-label">{tr('staffedEmployees')}</div>
                <div className="rst-value">{adequacy.distinctEmployees}</div>
                <div className="rst-sub">{tr('inSelectedRange')}</div>
              </div>
              <div className="rota-stat-tile rota-stat-violet">
                <div className="rst-icon">🗓️</div>
                <div className="rst-label">{tr('totalAssignments')}</div>
                <div className="rst-value">{rows.length}</div>
                <div className="rst-sub">{tr('overDays')} {adequacy.distinctDays}</div>
              </div>
              <div className="rota-stat-tile rota-stat-teal">
                <div className="rst-icon">📊</div>
                <div className="rst-label">{tr('avgDutiesPerDay')}</div>
                <div className="rst-value">{adequacy.avgDutiesPerDay}</div>
                <div className="rst-sub">{tr('dutiesScheduledPerDay')}</div>
              </div>
              <div className="rota-stat-tile rota-stat-amber">
                <div className="rst-icon">⏱️</div>
                <div className="rst-label">{tr('totalScheduledHours')}</div>
                <div className="rst-value">{adequacy.totalHours.toLocaleString()}</div>
                <div className="rst-sub">
                  {tr('avgHoursPerEmployee')}: {adequacy.distinctEmployees ? Math.round(adequacy.totalHours / adequacy.distinctEmployees) : 0}
                </div>
              </div>
            </div>
          )}

          <div className="wgrid">
            <div className="w-8 panel glass" style={{ padding: 18 }}>
              <h3 style={{ margin: 0 }}>📈 {tr('staffingTrend')}</h3>
              <TrendArea data={staffingTrend} name={tr('hours')} height={280} />
            </div>
            <div className="w-4 panel glass" style={{ padding: 18 }}>
              <h3 style={{ margin: 0 }}>🥧 {tr('dutyTypeMix')}</h3>
              <DonutChart data={dutyTypeMix} height={280} colors={dutyTypeMix.map((d) => d.color)} />
            </div>
            <div className="w-6 panel glass" style={{ padding: 18 }}>
              <h3 style={{ margin: 0 }}>👤 {tr('perEmployeeHours')}</h3>
              <BarsH data={perEmployeeHours} height={320} />
            </div>
            <div className="w-6 panel glass" style={{ padding: 18 }}>
              <h3 style={{ margin: 0 }}>🩺 {tr('coverageTrend')}</h3>
              {coverageTrend.length === 0 ? <div className="empty" style={{ marginTop: 16 }}>{tr('noCoverageDuties')}</div> : (
                <TrendArea data={coverageTrend} name={tr('coverageDuty')} height={320} />
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/* --------------------------------- today duty ------------------------------- */
// "On duty right now" = a precise datetime-span check (start <= now <=
// end), not just rota_date === today — an overnight shift that started
// yesterday still counts as "on duty now," which is what a live
// dashboard should show.
function RotaTodayDashboard({ deptCode: initialDeptCode }) {
  const { tr, lang, getRotaMonth } = useStore();
  const [deptCode, setDeptCode] = useState(initialDeptCode);
  useEffect(() => { setDeptCode(initialDeptCode); }, [initialDeptCode]);
  const now = new Date();
  const [query, setQuery] = useState('');
  const [data, setData] = useState(null);

  // Own fetch (not reused from the Grid tab's month state) so this tab's
  // department filter is real, not just inherited — "today" always
  // falls within the current calendar month, so this only ever needs
  // that one month's data.
  useEffect(() => {
    getRotaMonth(now.getFullYear(), now.getMonth() + 1, deptCode).then(setData).catch(() => setData(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deptCode]);

  const dutyTypeById = useMemo(() => new Map((data?.dutyTypes || []).map((d) => [d.id, d])), [data]);

  const onDutyNow = useMemo(() => {
    const empByPn = new Map((data?.employees || []).map((e) => [e.personnel_number, e]));
    return (data?.assignments || [])
      .filter((a) => new Date(a.start_datetime) <= now && now <= new Date(a.end_datetime))
      .map((a) => ({
        ...a,
        empName: empByPn.get(a.personnel_number)
          ? (lang === 'ar' ? empByPn.get(a.personnel_number).name_arabic : empByPn.get(a.personnel_number).name_english)
          : a.personnel_number,
        dutyType: dutyTypeById.get(a.duty_type_id),
        loc: (data?.locations || []).find((l) => l.id === a.location_id),
      }));
  }, [data, dutyTypeById, lang]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return onDutyNow;
    return onDutyNow.filter((a) => a.empName.toLowerCase().includes(q));
  }, [onDutyNow, query]);

  const byDutyType = useMemo(() => {
    const m = new Map();
    for (const a of filtered) {
      const key = a.dutyType?.id ?? 'other';
      if (!m.has(key)) m.set(key, { dutyType: a.dutyType, rows: [] });
      m.get(key).rows.push(a);
    }
    return [...m.values()];
  }, [filtered]);

  return (
    <div>
      <div className="panel glass" style={{ padding: 16, marginBottom: 16 }}>
        <div className="row" style={{ gap: 10, flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <div style={{ flex: 1, minWidth: 160 }}>
            <h3 style={{ margin: 0 }}>🟢 {tr('onDutyNow')}</h3>
            <div className="hint" style={{ marginTop: 4 }}>{onDutyNow.length} {tr('employeesWord')}</div>
          </div>
          <select className="select" value={deptCode} onChange={(e) => setDeptCode(e.target.value)} style={{ maxWidth: 200 }}>
            {DEPARTMENTS.filter((d) => ROTA_DEPARTMENTS.includes(d.code)).map((d) => (
              <option key={d.code} value={d.code}>{deptName(d.code, lang)}</option>
            ))}
          </select>
        </div>
        <input className="input" type="search" value={query} placeholder={tr('search')}
          onChange={(e) => setQuery(e.target.value)} style={{ marginTop: 10, maxWidth: 280 }} />
      </div>
      {byDutyType.length === 0 ? (
        <div className="panel glass"><div className="empty">{tr('noData')}</div></div>
      ) : (
        <div className="cards">
          {byDutyType.map(({ dutyType, rows }) => (
            <div key={dutyType?.id ?? 'other'} className="panel glass" style={{ padding: 14 }}>
              <div className="row" style={{ gap: 6 }}>
                <span className="rc-dot" style={{ background: dutyType?.color || 'var(--accent)', width: 10, height: 10, borderRadius: '50%' }} />
                <b>{dutyType ? (lang === 'ar' ? dutyType.name_ar : dutyType.name_en) : tr('dutyType')}</b>
                <span style={{ flex: 1 }} />
                <span className="badge st_new">{rows.length}</span>
              </div>
              <div style={{ marginTop: 8 }}>
                {rows.map((r) => (
                  <div key={r.id} className="row" style={{ padding: '6px 0', borderTop: '1px solid var(--hairline)', gap: 6, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 12.5, fontWeight: 600, flex: 1 }}>{r.empName}</span>
                    {r.loc && <span className="muted" style={{ fontSize: 11.5 }}>{lang === 'ar' ? r.loc.name_ar : r.loc.name_en}</span>}
                    {!!r.is_coverage && <span className="badge sla-risk" style={{ fontSize: 10 }}>🩺</span>}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ----------------------------------- page ---------------------------------- */
export default function Rota() {
  const {
    tr, lang, user, rotaDutyTypes, rotaLocations, rotaPatterns,
    getRotaMonth, createRotaMonth, publishRotaMonth, copyPreviousRotaMonth, removeRotaAssignment, validateRotaMonth,
    cancelRotaPatternAssignment,
  } = useStore();
  const canManage = CAN_MANAGE_ROLES.includes(user.role);
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [deptCode, setDeptCode] = useState(ROTA_DEPARTMENTS.includes(user.dept_code) ? user.dept_code : ROTA_DEPARTMENTS[0]);
  // Section isn't on Workforce employee data (HR export has no section
  // column, only department — see backend/migrations/016), so this can't
  // filter WHICH employees appear. It narrows the Location picker/options
  // instead, since rota_locations does carry dept_code, and is honest
  // about that limit rather than a filter that silently does nothing.
  const [sectionCode, setSectionCode] = useState('');
  const gridScrollRef = useRef(null);
  const [data, setData] = useState(null);
  const [selected, setSelected] = useState(() => new Set());
  const [allocDate, setAllocDate] = useState(null);
  const [assigningDate, setAssigningDate] = useState(false);
  const [applyingPattern, setApplyingPattern] = useState(false);
  const [applyPatternId, setApplyPatternId] = useState(null);
  const [validation, setValidation] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [detailAssignment, setDetailAssignment] = useState(null);
  const [view, setView] = useState('grid');

  const load = () => {
    getRotaMonth(year, month, deptCode).then(setData).catch((ex) => setErr(ex.message));
  };
  useEffect(() => { load(); setSelected(new Set()); setValidation(null); }, [year, month, deptCode]);
  useEffect(() => { setSectionCode(''); }, [deptCode]);

  const deptSections = useMemo(() => SECTIONS.filter((s) => s.dept === deptCode && s.active !== false), [deptCode]);

  const days = useMemo(() => {
    const n = new Date(year, month, 0).getDate();
    return Array.from({ length: n }, (_, i) => i + 1);
  }, [year, month]);

  const assignmentsByEmpDate = useMemo(() => {
    const map = new Map();
    for (const a of data?.assignments || []) {
      const key = `${a.personnel_number}_${a.rota_date.slice(0, 10)}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(a);
    }
    return map;
  }, [data]);

  const dutyTypeById = useMemo(() => new Map((data?.dutyTypes || []).map((d) => [d.id, d])), [data]);

  const toggleEmployee = (pn) => {
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(pn)) next.delete(pn); else next.add(pn);
      return next;
    });
  };
  const selectAll = () => setSelected(new Set((data?.employees || []).map((e) => e.personnel_number)));
  const clearSelection = () => setSelected(new Set());

  const ensureMonth = async () => {
    if (data?.rotaMonth) return data.rotaMonth.id;
    const r = await createRotaMonth({ year, month, deptCode });
    const fresh = await getRotaMonth(year, month, deptCode);
    setData(fresh);
    return r.id;
  };

  const removeDuty = async (a) => {
    if (a.pattern_assignment_id) {
      const r = await cancelRotaPatternAssignment(a.pattern_assignment_id, {});
      if (r.needsConfirmation) {
        if (window.confirm(`${tr('confirmCancelPattern')} (${r.generatedCount} ${tr('generatedDuties')}, ${r.manualOverrideCount} ${tr('manualOverride')})`)) {
          await cancelRotaPatternAssignment(a.pattern_assignment_id, { cancelOverrides: true });
        }
      }
      load();
      return;
    }
    if (window.confirm(tr('confirmRemoveDuty'))) {
      const r = await removeRotaAssignment(a.id);
      if (r?.pendingApproval) window.alert(tr('submittedForApproval'));
      load();
    }
  };

  const MONTH_NAMES = lang === 'ar'
    ? ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']
    : ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const shiftMonth = (delta) => {
    let m = month + delta, y = year;
    if (m < 1) { m = 12; y -= 1; } else if (m > 12) { m = 1; y += 1; }
    setMonth(m); setYear(y);
  };

  return (
    <div>
      <div className="panel glass rota-hero">
        <div className="rota-hero-glyph">🗓️</div>
        <div className="rota-hero-text">
          <h1>{tr('rotaNav')}</h1>
          <div className="hint">{tr('rotaHint')}</div>
        </div>
      </div>

      <div className="rota-toolbar">
        <select className="select" value={deptCode} onChange={(e) => setDeptCode(e.target.value)} style={{ maxWidth: 220 }}>
          {DEPARTMENTS.filter((d) => ROTA_DEPARTMENTS.includes(d.code)).map((d) => (
            <option key={d.code} value={d.code}>{deptName(d.code, lang)}</option>
          ))}
        </select>
        <select className="select" value={sectionCode} onChange={(e) => setSectionCode(e.target.value)}
          style={{ maxWidth: 200 }} title={tr('sectionFilterNote')}>
          <option value="">{tr('allSections')}</option>
          {deptSections.map((s) => <option key={s.code} value={s.code}>{sectionName(s.code, lang)}</option>)}
        </select>
        <div className="rota-month-stepper">
          <button onClick={() => shiftMonth(-1)} aria-label="prev">‹</button>
          <span className="rota-month-label">{MONTH_NAMES[month - 1]} {year}</span>
          <button onClick={() => shiftMonth(1)} aria-label="next">›</button>
        </div>
        {data?.rotaMonth && (
          <span className={`badge ${data.rotaMonth.status === 'published' ? 'sla-ok' : 'st_new'}`}>
            {data.rotaMonth.status === 'published' ? `✅ ${tr('published')}` : `✎ ${tr('draft')}`}
          </span>
        )}
        <span style={{ flex: 1 }} />
        {canManage && (
          <>
            <button className="btn sm ghost" onClick={async () => {
              const id = await ensureMonth();
              setBusy(true);
              try { await copyPreviousRotaMonth(id); load(); } catch (ex) { setErr(ex.message); }
              setBusy(false);
            }} disabled={busy}>📋 {tr('copyPreviousMonth')}</button>
            <button className="btn sm ghost" onClick={async () => {
              const id = await ensureMonth();
              setBusy(true);
              try { const r = await validateRotaMonth(id); setValidation(r); } catch (ex) { setErr(ex.message); }
              setBusy(false);
            }} disabled={busy}>🔍 {tr('validate')}</button>
            {data?.rotaMonth && data.rotaMonth.status === 'draft' && (
              <button className="btn sm primary" onClick={async () => {
                setBusy(true);
                try { await publishRotaMonth(data.rotaMonth.id); load(); } catch (ex) { setErr(ex.message); }
                setBusy(false);
              }} disabled={busy}>🚀 {tr('publishRota')}</button>
            )}
          </>
        )}
      </div>

      {err && <div className="hint" style={{ color: 'var(--danger)', marginBottom: 10 }}>{err}</div>}

      <div className="seg" style={{ marginBottom: 16, flexWrap: 'wrap' }}>
        <button className={view === 'grid' ? 'on' : ''} onClick={() => setView('grid')}>🗓️ {tr('rotaNav')}</button>
        <button className={view === 'today' ? 'on' : ''} onClick={() => setView('today')}>🟢 {tr('todayDuty')}</button>
        <button className={view === 'coverage' ? 'on' : ''} onClick={() => setView('coverage')}>🩺 {tr('coverageDashboard')}</button>
        <button className={view === 'report' ? 'on' : ''} onClick={() => setView('report')}>📊 {tr('rotaReport')}</button>
        <button className={view === 'summary' ? 'on' : ''} onClick={() => setView('summary')}>🧮 {tr('rotaSummaryReport')}</button>
        <button className={view === 'bi' ? 'on' : ''} onClick={() => setView('bi')}>📉 {tr('rotaBiDashboard')}</button>
      </div>

      {view === 'today' && <RotaTodayDashboard deptCode={deptCode} />}
      {view === 'coverage' && <CoverageSummary deptCode={deptCode} />}
      {view === 'report' && <RotaReport deptCode={deptCode} canManage={canManage} />}
      {view === 'summary' && <RotaSummaryReport deptCode={deptCode} />}
      {view === 'bi' && <RotaBiDashboard deptCode={deptCode} />}

      {view === 'grid' && (
        <>
          <PatternsPanel patterns={rotaPatterns} canManage={canManage} selectedCount={selected.size}
            onApply={() => { setApplyPatternId(null); setApplyingPattern(true); }}
            onApplyPattern={(id) => { setApplyPatternId(id); setApplyingPattern(true); }} />

          {validation && (
            <div className="panel glass" style={{ padding: 16, marginBottom: 16 }}>
              <h3 style={{ margin: 0 }}>🔍 {tr('validationResults')}</h3>
              <div className="row" style={{ gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                <span className="ktag">{tr('totalAssignments')}: {validation.totalAssignments}</span>
                <span className={`ktag${validation.restViolations.length ? '' : ''}`}
                  style={validation.restViolations.length ? { color: 'var(--danger)' } : undefined}>
                  {tr('restViolations')}: {validation.restViolations.length}
                </span>
              </div>
              {validation.restViolations.length > 0 && (
                <ul style={{ margin: '10px 0 0', paddingInlineStart: 18 }}>
                  {validation.restViolations.map((v, i) => (
                    <li key={i} style={{ fontSize: 12.5 }}>
                      {v.personnelNumber}: {v.gapHours.toFixed(1)}{tr('hours')} {tr('restBetweenDuties')}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {canManage && selected.size > 0 && (
            <div className="callout warn" style={{ marginBottom: 16, alignItems: 'center' }}>
              <span className="c-icon">👥</span>
              <div style={{ flex: 1 }}>
                <b>{selected.size}</b> {tr('employeesSelected')}
              </div>
              <button className="btn sm primary" onClick={() => setAssigningDate(true)}>📅 {tr('assignDuty')}</button>
            </div>
          )}

          {canManage && (data?.employees || []).length > 0 && (
            <div className="row" style={{ gap: 8, marginBottom: 8 }}>
              <button className="btn sm ghost" onClick={selectAll}>☑️ {tr('selectAll')}</button>
              {selected.size > 0 && <button className="btn sm ghost" onClick={clearSelection}>✕ {tr('clearSelection')}</button>}
            </div>
          )}

          <div className="row" style={{ gap: 8, marginBottom: 8, alignItems: 'center' }}>
            <span className="hint" style={{ margin: 0 }}>{tr('scrollHint')}</span>
            <span style={{ flex: 1 }} />
            <button className="btn sm ghost" title={tr('scrollToStart')} onClick={() => gridScrollRef.current?.scrollTo({ left: 0, behavior: 'smooth' })}>⏮</button>
            <button className="btn sm ghost" onClick={() => gridScrollRef.current?.scrollBy({ left: -(gridScrollRef.current.clientWidth * 0.85), behavior: 'smooth' })}>‹</button>
            <button className="btn sm ghost" onClick={() => gridScrollRef.current?.scrollBy({ left: gridScrollRef.current.clientWidth * 0.85, behavior: 'smooth' })}>›</button>
            <button className="btn sm ghost" title={tr('scrollToEnd')} onClick={() => gridScrollRef.current?.scrollTo({ left: gridScrollRef.current.scrollWidth, behavior: 'smooth' })}>⏭</button>
          </div>

          <div className="panel glass rota-grid-wrap" ref={gridScrollRef} style={{ overflowX: 'auto', padding: 0 }}>
            <table className="tbl" style={{ minWidth: 900 }}>
              <thead>
                <tr>
                  <th style={{ position: 'sticky', insetInlineStart: 0, background: 'var(--glass-strong)', zIndex: 2 }}>{tr('employee')}</th>
                  {days.map((d) => <th key={d} style={{ minWidth: 34, textAlign: 'center' }}>{d}</th>)}
                </tr>
              </thead>
              <tbody>
                {(data?.employees || []).length === 0 && (
                  <tr><td colSpan={days.length + 1} className="empty">{tr('noEmployeesInDept')}</td></tr>
                )}
                {(data?.employees || []).map((emp) => (
                  <tr key={emp.personnel_number}>
                    <td style={{ position: 'sticky', insetInlineStart: 0, background: 'var(--glass-strong)', zIndex: 1, cursor: canManage ? 'pointer' : 'default' }}
                      onClick={() => canManage && toggleEmployee(emp.personnel_number)}>
                      <label className="rota-emp-cell">
                        {canManage && <input type="checkbox" checked={selected.has(emp.personnel_number)} onChange={() => toggleEmployee(emp.personnel_number)} />}
                        <span className="rota-emp-name">{lang === 'ar' ? emp.name_arabic : emp.name_english}</span>
                      </label>
                    </td>
                    {days.map((d) => {
                      const dateStr = `${year}-${pad(month)}-${pad(d)}`;
                      const cellAssignments = assignmentsByEmpDate.get(`${emp.personnel_number}_${dateStr}`) || [];
                      return (
                        <td key={d} style={{ textAlign: 'center', padding: 3 }}>
                          {cellAssignments.map((a) => {
                            const dt = dutyTypeById.get(a.duty_type_id);
                            const coversName = (lang === 'ar' ? a.covers_name_ar : a.covers_name_en) || a.covers_personnel_number;
                            const tooltip = [dt?.name_en, a.is_coverage && `${tr('coveringFor')}: ${coversName}`, a.is_manual_override && tr('manualOverride')]
                              .filter(Boolean).join(' — ');
                            return (
                              <span key={a.id}
                                className={`rota-chip${a.is_coverage ? ' rc-coverage' : ''}${a.is_manual_override ? ' rc-override' : ''}`}
                                title={tooltip} onClick={() => setDetailAssignment(a)}>
                                <span className="rc-dot" style={{ background: dt?.color || 'var(--accent)' }} />
                                {dt?.name_en?.slice(0, 3) || '?'}
                                {a.is_coverage && <span className="rc-badge">↳</span>}
                              </span>
                            );
                          })}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {assigningDate && (
        <AssignDateModal
          selectedCount={selected.size} year={year} month={month} days={days}
          onClose={() => setAssigningDate(false)}
          onPick={async (date) => {
            if (!data?.rotaMonth) await ensureMonth();
            setAssigningDate(false);
            setAllocDate(date);
          }}
        />
      )}

      {allocDate && data?.employees && (
        <AllocationModal
          rotaMonthId={data.rotaMonth?.id}
          dutyTypes={rotaDutyTypes} locations={rotaLocations} employees={data.employees}
          selectedEmployees={[...selected]} defaultDate={allocDate}
          onClose={() => setAllocDate(null)}
          onSaved={() => { setAllocDate(null); setSelected(new Set()); load(); }}
        />
      )}

      {applyingPattern && (
        <ApplyPatternModal
          patterns={rotaPatterns} selectedEmployees={[...selected]} preselectedPatternId={applyPatternId}
          onClose={() => setApplyingPattern(false)}
          onSaved={() => { setApplyingPattern(false); setSelected(new Set()); load(); }}
        />
      )}

      {detailAssignment && (
        <DutyDetailModal assignment={detailAssignment} dutyType={dutyTypeById.get(detailAssignment.duty_type_id)}
          canManage={canManage} onClose={() => setDetailAssignment(null)}
          onRemove={async (a) => { await removeDuty(a); }} />
      )}
    </div>
  );
}
