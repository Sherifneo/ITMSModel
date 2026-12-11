import React, { useMemo, useState } from 'react';
import { Routes, Route, Link, useParams, useNavigate } from 'react-router-dom';
import { useStore } from '../store.jsx';
import { Avatar, ProgressBar, ProjPriorityBadge, Modal, UserPicker } from '../ui.jsx';
import { BarsH } from '../charts.jsx';
import {
  deptName, userName, BOARD_COLS, projectHealth, PROGRAMS, programName,
  PROJECT_STATUSES, delayAging, USERS, WORKFLOW_APPROVER, DEPARTMENTS,
} from '../data.js';
import { timeAgo, fmtDate } from '../i18n.js';
import { downloadCsv, csvFilename } from '../csv.js';
import { NewTicketModal } from './Tickets.jsx';

/* ------------------------- graphical milestone timeline ------------------ */
const MS_COLOR = { done: 'var(--ok)', risk: 'var(--warn)', overdue: 'var(--danger)', pending: 'var(--ink-3)' };
const MS_STATES = ['done', 'risk', 'overdue', 'pending'];

// Milestones + any task with a due date share the same timeline. Task state
// uses the server-computed `overdue` flag rather than re-deriving it here.
function timelineItems(project, lang) {
  const fromMs = (project.ms || []).map((m) => ({
    label: m[lang], date: m.date, st: m.st, task: false,
  }));
  const fromTasks = (project.tasks || []).filter((t) => t.due).map((t) => ({
    label: t.title[lang],
    date: t.due,
    st: t.col === 'done' ? 'done' : (t.overdue ? 'overdue' : 'pending'),
    task: true,
    col: t.col,
  }));
  return [...fromMs, ...fromTasks].sort((a, b) => new Date(a.date) - new Date(b.date));
}

const monthKey = (d) => `${new Date(d).getFullYear()}-${String(new Date(d).getMonth() + 1).padStart(2, '0')}`;
const monthLabel = (key, lang) => new Date(`${key}-01T00:00:00`).toLocaleDateString(
  lang === 'ar' ? 'ar-SA' : 'en-GB', { month: 'short', year: 'numeric' });

// Detail list for one month, opened from a period card.
function PeriodModal({ periodKey, items, onClose }) {
  const { tr, lang } = useStore();
  return (
    <Modal title={monthLabel(periodKey, lang)} sub={`${items.length} ${tr('periodItems')}`} onClose={onClose}>
      {items.map((m, i) => (
        <div key={i} className="tl-item-row">
          <span className="ti-dot" style={{ background: MS_COLOR[m.st] }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 600 }}>{m.task ? '🔲' : '◆'} {m.label}</div>
            <div className="muted">{fmtDate(m.date, lang)}</div>
          </div>
          <span className={`badge ${m.st === 'done' ? 'h_green' : m.st === 'overdue' ? 'h_red' : m.st === 'risk' ? 'h_amber' : 'st_closed'}`}>
            {tr(`ms_${m.st}`)}
          </span>
        </div>
      ))}
    </Modal>
  );
}

// Detailed by default: the dated SVG axis, which reads as a real timeline.
// Compact view rolls up to one card per month so a long project doesn't sprawl.
function Timeline({ project }) {
  const { tr, lang } = useStore();
  const all = timelineItems(project, lang);
  // Detailed (dated axis) is the default view — the compact month roll-up is
  // the opt-in for long portfolios.
  const [mode, setMode] = useState('detailed');
  const [stFilter, setStFilter] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [openPeriod, setOpenPeriod] = useState(null);

  const ms = useMemo(() => all.filter((m) => {
    if (stFilter && m.st !== stFilter) return false;
    const d = new Date(m.date).getTime();
    if (from && d < new Date(from).getTime()) return false;
    if (to && d > new Date(to).getTime()) return false;
    return true;
  }), [all, stFilter, from, to]);

  const periods = useMemo(() => {
    const map = new Map();
    ms.forEach((m) => {
      const k = monthKey(m.date);
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(m);
    });
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [ms]);

  const filterBar = (
    <div className="filters" style={{ marginBottom: 10 }}>
      <div className="seg">
        <button className={mode === 'compact' ? 'on' : ''} onClick={() => setMode('compact')}>{tr('timelineCompact')}</button>
        <button className={mode === 'detailed' ? 'on' : ''} onClick={() => setMode('detailed')}>{tr('timelineDetailed')}</button>
      </div>
      <select className="select" value={stFilter} onChange={(e) => setStFilter(e.target.value)}>
        <option value="">{tr('timelineAll')}</option>
        {MS_STATES.map((s) => <option key={s} value={s}>{tr(`ms_${s}`)}</option>)}
      </select>
      <input className="input" type="date" title={tr('dateFrom')} value={from} onChange={(e) => setFrom(e.target.value)} />
      <input className="input" type="date" title={tr('dateTo')} value={to} onChange={(e) => setTo(e.target.value)} />
    </div>
  );

  if (!all.length) return <div className="empty">{tr('noMilestones')}</div>;

  const nowKey = monthKey(new Date());

  return (
    <>
      {filterBar}
      {ms.length === 0 ? <div className="empty">{tr('noTimelineMatch')}</div> : mode === 'compact' ? (
        <div className="tl-periods">
          {periods.map(([key, items]) => (
            <button key={key} type="button" className={`tl-period${key === nowKey ? ' is-now' : ''}`}
              onClick={() => setOpenPeriod(key)}>
              <div className="p-label">{monthLabel(key, lang)}</div>
              <div className="p-count">{items.length}</div>
              <div className="p-dots">
                {items.slice(0, 8).map((m, i) => (
                  <span key={i} className="p-dot" style={{ background: MS_COLOR[m.st] }} />
                ))}
                {items.length > 8 && <span className="muted" style={{ fontSize: 10 }}>+{items.length - 8} {tr('moreItems')}</span>}
              </div>
            </button>
          ))}
        </div>
      ) : (
        <TimelineSvg ms={ms} />
      )}
      {openPeriod && (
        <PeriodModal periodKey={openPeriod} onClose={() => setOpenPeriod(null)}
          items={periods.find(([k]) => k === openPeriod)?.[1] || []} />
      )}
    </>
  );
}

// Detailed axis view — labels truncated and staggered so they don't collide.
function TimelineSvg({ ms }) {
  const { tr, lang } = useStore();
  const W = 900, pad = 60;
  const rowH = 34;                     // vertical space per stagger row (2 text lines + gap)
  const dates = [...ms.map((m) => new Date(m.date).getTime()), Date.now()];
  let min = Math.min(...dates), max = Math.max(...dates);
  const span = Math.max(max - min, 86400e3 * 30);
  min -= span * 0.06; max += span * 0.06;
  const x = (t) => pad + ((t - min) / (max - min)) * (W - pad * 2);
  const midY = 52;
  const today = Date.now();
  const short = (s) => (s.length > 24 ? `${s.slice(0, 22)}…` : s);

  // Stagger by actual horizontal proximity, not array index: sort by x, then
  // assign each label the lowest row whose last-placed item is far enough
  // away on screen to not collide — items that happen to be adjacent in the
  // data but far apart on the axis correctly share a row, and dense clusters
  // (e.g. several milestones a day apart) fan out across as many rows as
  // they actually need instead of wrapping into a fixed depth of 4.
  const MIN_GAP_PX = 92;
  const ordered = ms.map((m, i) => ({ m, i, mx: x(new Date(m.date).getTime()) })).sort((a, b) => a.mx - b.mx);
  const rowLastX = [];
  const rowOf = new Map();
  for (const item of ordered) {
    let row = rowLastX.findIndex((lastX) => item.mx - lastX >= MIN_GAP_PX);
    if (row === -1) { row = rowLastX.length; rowLastX.push(item.mx); }
    else rowLastX[row] = item.mx;
    rowOf.set(item.i, row);
  }
  const rows = Math.max(1, rowLastX.length);
  const H = 90 + rows * rowH;

  return (
    <svg width="100%" viewBox={`0 0 ${W} ${H}`} role="img" style={{ maxWidth: '100%' }}>
      <line x1={pad - 20} x2={W - pad + 20} y1={midY} y2={midY} stroke="var(--hairline-strong)" strokeWidth="4" strokeLinecap="round" />
      <line x1={pad - 20} x2={Math.min(x(today), W - pad + 20)} y1={midY} y2={midY} stroke="var(--cat-1)" strokeWidth="4" strokeLinecap="round" opacity="0.55" />
      <line x1={x(today)} x2={x(today)} y1={20} y2={H - 10} stroke="var(--danger)" strokeDasharray="4 4" strokeWidth="1.5" />
      <text x={x(today)} y={13} textAnchor="middle" fontSize="10.5" fontWeight="800" fill="var(--danger)">{tr('today')}</text>
      {ms.map((m, i) => {
        const mx = x(new Date(m.date).getTime());
        const ty = midY + 26 + rowOf.get(i) * rowH;
        return (
          <g key={i}>
            <line x1={mx} x2={mx} y1={midY + 6} y2={ty - 10} stroke="var(--hairline-strong)" />
            {m.task
              ? <rect x={mx - 6} y={midY - 6} width={12} height={12} rx={3} fill={MS_COLOR[m.st]} stroke="var(--marker-ring)" strokeWidth="2.5" />
              : <circle cx={mx} cy={midY} r={7} fill={MS_COLOR[m.st]} stroke="var(--marker-ring)" strokeWidth="2.5" />}
            <text x={mx} y={ty} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="var(--ink)">{short(m.label)}</text>
            <text x={mx} y={ty + 11} textAnchor="middle" fontSize="9" fill="var(--ink-3)">{fmtDate(m.date, lang)}</text>
          </g>
        );
      })}
    </svg>
  );
}

/* --------------------------------- cards -------------------------------- */
export function ProjectCard({ p }) {
  const { tr, lang } = useStore();
  const health = projectHealth(p);
  const escalated = p.escalations?.some((e) => e.state === 'open');
  return (
    <Link to={`${p.id}`} className="panel glass" style={{ textDecoration: 'none', color: 'inherit' }}>
      <div className="row" style={{ flexWrap: 'wrap' }}>
        <span className="ktag">#{p.legacy}</span>
        <span className="badge st_triage">{programName(p.program, lang)}</span>
        {p.level && <span className="badge st_new">{p.level}</span>}
        <ProjPriorityBadge p={p.priority} />
        <span className={`badge h_${health}`}>{tr(`h_${health}`)}</span>
        {escalated && <span className="badge sla-breach">🔺 {tr('escalated')}</span>}
        <span style={{ flex: 1 }} />
        <Avatar id={p.owner} sm />
      </div>
      <h3 style={{ margin: '12px 0 4px', fontSize: 15 }}>{p.name[lang]}</h3>
      <div className="muted" style={{ marginBottom: 10 }}>
        {deptName(p.dept, lang)}
        {p.stakeholder && <> · {tr('stakeholder')}: {p.stakeholder}</>}
        {/* Real team FK when set; the legacy free-text note is the fallback
            for the originally seeded rows. */}
        {(p.team || p.teamNote) && <> · {tr('team')}: {p.team ? p.team[lang] : p.teamNote}</>}
      </div>
      <div className="row" style={{ marginBottom: 6 }}>
        <span className="badge st_in_progress" style={{ fontSize: 10 }}>{tr(`ps_${p.status}`)}</span>
        <span style={{ flex: 1 }} />
        <b style={{ fontSize: 12.5 }}>{p.completion}%</b>
      </div>
      <ProgressBar pct={p.completion} />
      {p.delayed && p.delayReason && (
        <div className="hint" style={{ marginTop: 10, color: 'var(--warn)' }}>⏰ {p.delayReason[lang]}</div>
      )}
    </Link>
  );
}

/* ---------------------------- create project ----------------------------- */
const CAN_CREATE_PROJECT = ['admin', 'dept_head', 'ict_manager', 'section_manager'];

function NewProjectModal({ onClose }) {
  const { tr, lang, user, users, teams, createProject, addProjectDocument } = useStore();
  const [nameEn, setNameEn] = useState('');
  const [nameAr, setNameAr] = useState('');
  const [description, setDescription] = useState('');
  const [deptCode, setDeptCode] = useState(user.dept_code || '');
  const [businessDeptCode, setBusinessDeptCode] = useState('');
  const [stakeholderId, setStakeholderId] = useState(null);
  const [ownerId, setOwnerId] = useState(user.id);
  const [teamId, setTeamId] = useState('');
  const [program, setProgram] = useState('erp');
  const [priority, setPriority] = useState('medium');
  const [plannedStart, setPlannedStart] = useState('');
  const [plannedEnd, setPlannedEnd] = useState('');
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const fileRef = React.useRef(null);

  const submit = async () => {
    setBusy(true); setErr('');
    try {
      // No dedicated "business department" column on the backend yet — fold
      // it into the existing free-text stakeholder field as "Dept — Name"
      // so this ships without a migration/backend redeploy. Every place
      // that displays `stakeholder` (project card, project header) already
      // renders it as a plain string, so this composes cleanly there.
      const businessDept = DEPARTMENTS.find((d) => d.code === businessDeptCode);
      const stakeholderUser = users.find((u) => u.id === stakeholderId);
      const stakeholderName = stakeholderUser ? (lang === 'ar' ? stakeholderUser.name_ar : stakeholderUser.name_en) : '';
      const stakeholder = [businessDept?.en, stakeholderName].filter(Boolean).join(' — ');
      // The project must exist before documents can be attached to it —
      // same two-step create-then-upload pattern as new-ticket attachments.
      const created = await createProject({
        nameEn: nameEn.trim(), nameAr: nameAr.trim(), description: description.trim(),
        deptCode, ownerId, teamId: teamId ? Number(teamId) : null,
        program, priority, stakeholder: stakeholder || null,
        plannedStart: plannedStart || null, plannedEnd: plannedEnd || null,
      });
      for (const f of files) {
        try { await addProjectDocument(created.id, f); }
        catch (ex) { setErr(`${tr('attachmentFailed')}: ${f.name} — ${ex.message}`); }
      }
      onClose();
    } catch (e) { setErr(e.message); setBusy(false); }
  };

  return (
    <Modal title={tr('createProject')} onClose={onClose}>
      <div className="grid2b" style={{ marginTop: 0 }}>
        <div>
          <label className="fld">{tr('projectName')}</label>
          <input className="input" autoFocus value={nameEn} onChange={(e) => setNameEn(e.target.value)} />
        </div>
        <div>
          <label className="fld">{tr('projectNameAr')}</label>
          <input className="input" dir="rtl" value={nameAr} onChange={(e) => setNameAr(e.target.value)} />
        </div>
      </div>

      <label className="fld">{tr('projectDescription')}</label>
      <textarea className="input" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />

      <div className="grid2b" style={{ marginTop: 0 }}>
        <div>
          <label className="fld">{tr('ownerDepartment')}</label>
          <select className="select" value={deptCode} onChange={(e) => setDeptCode(e.target.value)}>
            <option value="">{tr('selectDepartment')}</option>
            {DEPARTMENTS.map((d) => <option key={d.code} value={d.code}>{d.code} — {d.en}</option>)}
          </select>
          <div className="hint">{tr('ownerDepartmentHint')}</div>
        </div>
        <div>
          <label className="fld">{tr('businessDepartment')}</label>
          <select className="select" value={businessDeptCode}
            onChange={(e) => { setBusinessDeptCode(e.target.value); setStakeholderId(null); }}>
            <option value="">{tr('selectDepartment')}</option>
            {DEPARTMENTS.map((d) => <option key={d.code} value={d.code}>{d.code} — {d.en}</option>)}
          </select>
          <div className="hint">{tr('businessDepartmentHint')}</div>
        </div>
      </div>

      <div className="grid2b" style={{ marginTop: 0 }}>
        <div>
          <label className="fld">{tr('projectManager')}</label>
          <UserPicker value={ownerId} onChange={setOwnerId} allowEmpty={false} />
        </div>
        <div>
          <label className="fld">{tr('stakeholder')}</label>
          <UserPicker value={stakeholderId} onChange={setStakeholderId}
            placeholder={tr('stakeholderPlaceholder')}
            filter={businessDeptCode ? (u) => u.dept_code === businessDeptCode : undefined} />
          <div className="hint">{tr('stakeholderHint')}</div>
        </div>
      </div>

      <div className="grid2b" style={{ marginTop: 0 }}>
        <div>
          <label className="fld">{tr('team')}</label>
          <select className="select" value={teamId} onChange={(e) => setTeamId(e.target.value)}>
            <option value="">{tr('noTeamAssigned')}</option>
            {teams.map((t) => <option key={t.id} value={t.id}>{t.name.en}</option>)}
          </select>
        </div>
        <div>
          <label className="fld">{tr('program')}</label>
          <select className="select" value={program} onChange={(e) => setProgram(e.target.value)}>
            {PROGRAMS.map((pg) => <option key={pg.code} value={pg.code}>{pg.en}</option>)}
          </select>
        </div>
      </div>

      <div className="grid2b" style={{ marginTop: 0 }}>
        <div>
          <label className="fld">{tr('priority')}</label>
          <select className="select" value={priority} onChange={(e) => setPriority(e.target.value)}>
            {['critical', 'high', 'medium', 'low'].map((p) => <option key={p} value={p}>{tr(`p_${p}`)}</option>)}
          </select>
        </div>
        <div>
          <label className="fld">📅 {tr('plannedStart')}</label>
          <input className="input" type="date" value={plannedStart} onChange={(e) => setPlannedStart(e.target.value)} />
        </div>
      </div>

      <label className="fld">📅 {tr('plannedEnd')}</label>
      <input className="input" type="date" value={plannedEnd} onChange={(e) => setPlannedEnd(e.target.value)} />

      <label className="fld">📎 {tr('documents')}</label>
      <input ref={fileRef} type="file" multiple style={{ display: 'none' }}
        onChange={(e) => { setFiles((fs) => [...fs, ...e.target.files]); e.target.value = ''; }} />
      <div className="row" style={{ flexWrap: 'wrap' }}>
        <button className="btn sm ghost" onClick={() => fileRef.current?.click()}>📎 {tr('addAttachment')}</button>
        {files.map((f, i) => (
          <span key={i} className="ktag">📎 {f.name}</span>
        ))}
      </div>
      <div className="hint">{tr('attachmentLimits')}</div>

      {err && <div className="hint" style={{ color: 'var(--danger)', marginTop: 10 }}>{err}</div>}
      <div className="modal-actions">
        <button className="btn" onClick={onClose} disabled={busy}>{tr('cancel')}</button>
        <button className="btn primary" disabled={busy || !nameEn.trim() || !deptCode} onClick={submit}>
          {busy ? '…' : tr('save')}
        </button>
      </div>
    </Modal>
  );
}

function EditProjectModal({ project, onClose }) {
  const { tr, updateProject } = useStore();
  const [priority, setPriority] = useState(project.priority);
  const [status, setStatus] = useState(project.status);
  const [completion, setCompletion] = useState(project.completion);
  const [ownerId, setOwnerId] = useState(project.owner);
  const [stakeholder, setStakeholder] = useState(project.stakeholder || '');
  const [plannedStart, setPlannedStart] = useState(project.start ? project.start.slice(0, 10) : '');
  const [plannedEnd, setPlannedEnd] = useState(project.end ? project.end.slice(0, 10) : '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async () => {
    setBusy(true); setErr('');
    try {
      await updateProject(project.id, {
        priority, status, completion: Number(completion), ownerId,
        stakeholder: stakeholder.trim() || null, plannedStart: plannedStart || null,
        plannedEnd: plannedEnd || null,
      });
      onClose();
    } catch (ex) { setErr(ex.message); setBusy(false); }
  };

  return (
    <Modal title={tr('editProject')} sub={`${project.name.en} (${project.code})`} onClose={onClose}>
      <div className="grid2b" style={{ marginTop: 0 }}>
        <div>
          <label className="fld">{tr('priority')}</label>
          <select className="select" value={priority} onChange={(e) => setPriority(e.target.value)}>
            {['critical', 'high', 'medium', 'low'].map((p) => <option key={p} value={p}>{tr(`p_${p}`)}</option>)}
          </select>
        </div>
        <div>
          <label className="fld">{tr('status')}</label>
          <select className="select" value={status} onChange={(e) => setStatus(e.target.value)}>
            {PROJECT_STATUSES.map((s) => <option key={s} value={s}>{tr(`ps_${s}`)}</option>)}
          </select>
        </div>
      </div>

      <label className="fld">{tr('completion')} (%)</label>
      <input className="input" type="number" min="0" max="100" value={completion}
        onChange={(e) => setCompletion(e.target.value)} />

      <div className="grid2b" style={{ marginTop: 0 }}>
        <div>
          <label className="fld">{tr('projectManager')}</label>
          <UserPicker value={ownerId} onChange={setOwnerId} allowEmpty={false} />
        </div>
        <div>
          <label className="fld">📅 {tr('plannedStart')}</label>
          <input className="input" type="date" value={plannedStart} onChange={(e) => setPlannedStart(e.target.value)} />
        </div>
      </div>

      <label className="fld">📅 {tr('plannedEnd')}</label>
      <input className="input" type="date" value={plannedEnd} onChange={(e) => setPlannedEnd(e.target.value)} />

      <label className="fld">{tr('stakeholder')}</label>
      <input className="input" value={stakeholder} onChange={(e) => setStakeholder(e.target.value)} />

      {err && <div className="hint" style={{ color: 'var(--danger)', marginTop: 8 }}>{err}</div>}
      <div className="modal-actions">
        <button className="btn" onClick={onClose} disabled={busy}>{tr('cancel')}</button>
        <button className="btn primary" disabled={busy} onClick={submit}>{busy ? '…' : tr('save')}</button>
      </div>
    </Modal>
  );
}

// Requires typing the project's exact English name before Delete becomes
// clickable — the app's first destructive-delete confirmation of this
// weight, since deleting a project takes every task/milestone/escalation/
// document under it out of every list along with it (soft delete, but
// still not something to trigger by a stray click).
function DeleteProjectModal({ project, onClose, onDeleted }) {
  const { tr, deleteProject } = useStore();
  const [confirmName, setConfirmName] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const matches = confirmName.trim() === project.name.en.trim();

  const submit = async () => {
    setBusy(true); setErr('');
    try { await deleteProject(project.id, confirmName.trim()); onDeleted(); }
    catch (ex) { setErr(ex.message); setBusy(false); }
  };

  return (
    <Modal title={`🗑 ${tr('deleteProject')}`} sub={`${project.name.en} (${project.code})`} onClose={onClose}>
      <div className="callout warn">
        <span className="c-icon">⚠️</span>
        <div>{tr('deleteProjectWarning')}</div>
      </div>
      <label className="fld">{tr('typeNameToConfirm')} <b>{project.name.en}</b></label>
      <input className="input" value={confirmName} onChange={(e) => setConfirmName(e.target.value)} autoFocus />
      {err && <div className="hint" style={{ color: 'var(--danger)', marginTop: 8 }}>{err}</div>}
      <div className="modal-actions">
        <button className="btn" onClick={onClose} disabled={busy}>{tr('cancel')}</button>
        <button className="btn danger" disabled={busy || !matches} onClick={submit}>
          {busy ? '…' : tr('deleteProject')}
        </button>
      </div>
    </Modal>
  );
}

/* ------------------------------- portfolio ------------------------------- */
function Portfolio() {
  const { tr, lang, user, projects } = useStore();
  const [creating, setCreating] = useState(false);
  const canCreate = CAN_CREATE_PROJECT.includes(user.role);
  const [view, setView] = useState('active'); // active | completed
  const [dept, setDept] = useState('');
  const [program, setProgram] = useState('');
  const [status, setStatus] = useState('');
  const [prio, setPrio] = useState('');
  // Clicking a KPI card sets this to filter the list to that group; clicking
  // the same card again clears it. Independent of the dropdown filters below
  // (dept/program/status/prio), which still combine with it.
  const [quickFilter, setQuickFilter] = useState(''); // '' | in_progress | delayed | escalated | breach
  const delayedOnly = quickFilter === 'delayed';

  const kpi = {
    total: projects.length,
    inprog: projects.filter((p) => p.status === 'in_progress').length,
    delayed: projects.filter((p) => p.delayed && p.status !== 'completed').length,
    escalated: projects.filter((p) => p.escalations?.some((e) => e.state === 'open')).length,
    breach: projects.filter((p) => (p.overdueTasks || 0) > 0 && p.status !== 'completed').length,
    overdueAuto: projects.filter((p) => p.escalations?.some((e) => e.state === 'open' && e.trigger === 'overdue')).length,
    completed: projects.filter((p) => p.status === 'completed').length,
  };

  const list = useMemo(() => {
    let l = projects.filter((p) => (view === 'completed' ? p.status === 'completed' : p.status !== 'completed'));
    if (dept) l = l.filter((p) => p.dept === dept);
    if (program) l = l.filter((p) => p.program === program);
    if (status) l = l.filter((p) => p.status === status);
    if (prio) l = l.filter((p) => p.priority === prio);
    if (quickFilter === 'in_progress') l = l.filter((p) => p.status === 'in_progress');
    if (quickFilter === 'delayed') l = l.filter((p) => p.delayed);
    if (quickFilter === 'escalated') l = l.filter((p) => p.escalations?.some((e) => e.state === 'open'));
    if (quickFilter === 'breach') l = l.filter((p) => (p.overdueTasks || 0) > 0);
    if (quickFilter === 'overdueAuto') l = l.filter((p) => p.escalations?.some((e) => e.state === 'open' && e.trigger === 'overdue'));
    return l;
  }, [projects, view, dept, program, status, prio, quickFilter]);

  const projDepts = [...new Set(projects.map((p) => p.dept))];
  const toggleQuickFilter = (key) => setQuickFilter((cur) => (cur === key ? '' : key));
  const kpis = [
    ['totalProjects', kpi.total, '📁', null],
    ['inProgressCount', kpi.inprog, '⚙️', 'in_progress'],
    ['delayedCount', kpi.delayed, '⏰', 'delayed'],
    ['escalatedCount', kpi.escalated, '🔺', 'escalated'],
    ['breachCount', kpi.breach, '🚨', 'breach'],
    ['overdueAutoCount', kpi.overdueAuto, '⏰', 'overdueAuto'],
  ];

  return (
    <div>
      <div className="cards" style={{ marginBottom: 14 }}>
        {kpis.map(([k, v, glyph, filterKey]) => (
          <div key={k} className="stat glass" style={{ cursor: 'pointer', outline: quickFilter === filterKey ? '2px solid var(--accent)' : 'none' }}
            onClick={() => toggleQuickFilter(filterKey)}>
            <div className="glyph">{glyph}</div>
            <div className="k">{tr(k)}</div>
            <div className="v">{v}</div>
          </div>
        ))}
        <div className="stat glass" style={{ cursor: 'pointer', outline: view === 'completed' ? '2px solid var(--accent)' : 'none' }}
          onClick={() => setView(view === 'completed' ? 'active' : 'completed')}>
          <div className="glyph">✅</div>
          <div className="k">{tr('completedCount')}</div>
          <div className="v">{kpi.completed}</div>
          <div className="sub">{view === 'completed' ? tr('activePortfolio') : tr('viewAll')} →</div>
        </div>
      </div>

      <div className="filters">
        <div className="section-title" style={{ margin: 0, flex: 1 }}>
          {view === 'completed' ? `✅ ${tr('completedProjects')}` : tr('activePortfolio')}
        </div>
        <select className="select" value={dept} onChange={(e) => setDept(e.target.value)}>
          <option value="">{tr('allDepartments')}</option>
          {projDepts.map((dp) => <option key={dp} value={dp}>{deptName(dp, lang)}</option>)}
        </select>
        <select className="select" value={program} onChange={(e) => setProgram(e.target.value)}>
          <option value="">{tr('allPrograms')}</option>
          {PROGRAMS.map((pg) => <option key={pg.code} value={pg.code}>{programName(pg.code, lang)}</option>)}
        </select>
        {view === 'active' && (
          <select className="select" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">{tr('allStatuses')}</option>
            {PROJECT_STATUSES.filter((s) => s !== 'completed').map((s) => <option key={s} value={s}>{tr(`ps_${s}`)}</option>)}
          </select>
        )}
        <select className="select" value={prio} onChange={(e) => setPrio(e.target.value)}>
          <option value="">{tr('allPriorities')}</option>
          {['critical', 'high', 'medium', 'low'].map((p) => <option key={p} value={p}>{tr(`p_${p}`)}</option>)}
        </select>
        {view === 'active' && (
          <div className="seg">
            <button className={!delayedOnly ? 'on' : ''} onClick={() => setQuickFilter((cur) => (cur === 'delayed' ? '' : cur))}>{tr('allProjects')}</button>
            <button className={delayedOnly ? 'on' : ''} onClick={() => setQuickFilter('delayed')}>⏰ {tr('delayedOnly')}</button>
          </div>
        )}
        <button className="btn" disabled={!list.length} title={tr('exportCsv')}
          onClick={() => downloadCsv(csvFilename('sbahc-projects'), [
            [tr('code'), tr('projectName'), tr('department'), tr('program'), tr('status'),
              tr('priority'), tr('completion'), tr('delayedOnly'), tr('owner')],
            ...list.map((p) => [
              p.code, p.name[lang], deptName(p.dept, lang), programName(p.program, lang),
              tr(`ps_${p.status}`), tr(`p_${p.priority}`), `${p.completion}%`,
              p.delayed ? tr('yes') : tr('no'), userName(p.owner, lang),
            ]),
          ])}>⬇ {tr('export')}</button>
        {canCreate && (
          <button className="btn primary" onClick={() => setCreating(true)}>＋ {tr('newProject')}</button>
        )}
      </div>

      {creating && <NewProjectModal onClose={() => setCreating(false)} />}

      <div className="cards" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))' }}>
        {list.map((p) => <ProjectCard key={p.id} p={p} />)}
      </div>
      {list.length === 0 && <div className="empty">{tr('noTickets')}</div>}

      {view === 'active' && (
        <div className="grid2b">
          <div className="panel glass">
            <h3>⏰ {tr('delayAging')}</h3>
            <BarsH data={delayAging(projects)} height={220} />
          </div>
          <div className="panel glass">
            <h3>🔺 {tr('escalationLog')}</h3>
            {projects.flatMap((p) => p.escalations.filter((e) => e.state === 'open').map((e, i) => (
              <div key={`${p.id}-${i}`} style={{ padding: '8px 0', borderTop: '1px solid rgba(28,28,46,0.06)' }}>
                <div className="row">
                  <span className="ktag">#{p.legacy}</span>
                  <b style={{ fontSize: 12.5, flex: 1 }}>{p.name[lang]}</b>
                  <span className="muted">{timeAgo(e.at, lang)}</span>
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--ink-2)', marginTop: 4 }}>{e.reason[lang]}</div>
              </div>
            )))}
            {!projects.some((p) => p.escalations.some((e) => e.state === 'open')) && (
              <div className="empty">—</div>)}
          </div>
        </div>
      )}
    </div>
  );
}

/* --------------------------------- board -------------------------------- */
/* ------------------------------ task detail ------------------------------ */
function TaskModal({ project, taskId, onClose }) {
  const { tr, lang, user, projects, approveTask, taskComment, assignTask, deleteTask, setTaskPhase } = useStore();
  const proj = projects.find((p) => p.id === project.id);
  const task = proj?.tasks.find((t) => t.id === taskId);
  const [text, setText] = useState('');
  const [editAssignee, setEditAssignee] = useState(false);
  const [pick, setPick] = useState(null);
  const [assignErr, setAssignErr] = useState('');
  const [approveBusy, setApproveBusy] = useState(false);
  const [approveErr, setApproveErr] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteErr, setDeleteErr] = useState('');
  if (!task) return null;
  const done = task.col === 'done';
  const canApprove = task.col === 'review' && (user.role === 'admin' || user.id === WORKFLOW_APPROVER);
  const canDelete = proj.owner === user.id || user.role === 'admin';
  const colKey = { backlog: 'backlog', todo: 'todo', in_progress: 'inProgress', review: 'review', done: 'done' };

  return (
    <Modal title={task.title[lang]} sub={`${proj.name[lang]} (${proj.code})`} onClose={onClose}>
      <div className="row" style={{ marginTop: 12, flexWrap: 'wrap' }}>
        <span className="badge st_in_progress">{tr(colKey[task.col])}</span>
        {task.assignee && <span className="row" style={{ gap: 6 }}><Avatar id={task.assignee} sm /><b style={{ fontSize: 12.5 }}>{userName(task.assignee, lang)}</b></span>}
        {(task.est || task.estHours) && (
          <span className="ktag">
            ⏱ {task.est ? `${task.est} ${tr('days')}` : ''}
            {task.est && task.estHours ? ' ' : ''}
            {task.estHours ? `${task.estHours} ${tr('hoursLong')}` : ''}
          </span>
        )}
        {task.due && <span className="ktag">📅 {fmtDate(task.due, lang)}</span>}
        {task.overdue && <span className="badge sla-breach">⏰ {tr('overdue')}</span>}
        {task.fromTicket && <span className="ktag">🎫 {task.fromTicket}</span>}
      </div>

      {task.description && (
        <p style={{ fontSize: 13.5, color: 'var(--ink-2)', lineHeight: 1.55, marginTop: 10 }}>{task.description}</p>
      )}

      {/* Edit-in-place reassignment — recorded in task_history server-side. */}
      {!done && (
        editAssignee ? (
          <div className="row" style={{ marginTop: 12, flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 180 }}>
              <UserPicker value={pick ?? task.assignee} onChange={setPick} allowEmpty={false} />
            </div>
            <button className="btn sm" onClick={() => { setEditAssignee(false); setPick(null); setAssignErr(''); }}>
              {tr('cancel')}
            </button>
            <button className="btn sm primary" disabled={!pick || pick === task.assignee}
              onClick={async () => {
                setAssignErr('');
                try { await assignTask(task.id, pick); setEditAssignee(false); setPick(null); }
                catch (e) { setAssignErr(e.message); }
              }}>{tr('save')}</button>
          </div>
        ) : (
          <button className="btn sm ghost" style={{ marginTop: 12 }} onClick={() => setEditAssignee(true)}>
            👤 {tr('reassignTask')}
          </button>
        )
      )}
      {assignErr && <div className="hint" style={{ color: 'var(--danger)' }}>{assignErr}</div>}

      {!done && proj.phases.length > 0 && (
        <div style={{ marginTop: 12 }}>
          <label className="fld">🧩 {tr('phase')}</label>
          <select className="select" value={task.phaseId ?? ''}
            onChange={(e) => setTaskPhase(task.id, e.target.value ? Number(e.target.value) : null)}>
            <option value="">{tr('noPhase')}</option>
            {[...proj.phases].sort((a, b) => a.sequence - b.sequence).map((ph) => (
              <option key={ph.id} value={ph.id}>{ph.sequence} · {ph.name[lang]}</option>
            ))}
          </select>
        </div>
      )}

      {task.col === 'review' && !canApprove && (
        <div className="hint" style={{ marginTop: 12 }}>⏳ {tr('awaitingReview')} <b>{userName(WORKFLOW_APPROVER, lang)}</b></div>
      )}
      {canApprove && (
        <div className="row" style={{ marginTop: 14, flexDirection: 'column', alignItems: 'flex-start', gap: 6 }}>
          <button className="btn ok" disabled={approveBusy}
            onClick={async () => {
              setApproveBusy(true); setApproveErr('');
              try { await approveTask(proj.id, task.id); }
              catch (e) { setApproveErr(e.message); }
              finally { setApproveBusy(false); }
            }}>
            {approveBusy ? '…' : `✓ ${tr('approveTask')}`}
          </button>
          {approveErr && <div className="hint" style={{ color: 'var(--danger)' }}>{approveErr}</div>}
        </div>
      )}
      {canDelete && (
        <div style={{ marginTop: 14 }}>
          {deleting ? (
            <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
              <span className="hint" style={{ margin: 0 }}>{tr('confirmDeleteTask')}</span>
              <button className="btn sm" disabled={deleteBusy} onClick={() => { setDeleting(false); setDeleteErr(''); }}>
                {tr('cancel')}
              </button>
              <button className="btn sm danger" disabled={deleteBusy}
                onClick={async () => {
                  setDeleteBusy(true); setDeleteErr('');
                  try { await deleteTask(proj.id, task.id); onClose(); }
                  catch (e) { setDeleteErr(e.message); setDeleteBusy(false); }
                }}>
                {deleteBusy ? '…' : tr('deleteTask')}
              </button>
            </div>
          ) : (
            <button className="btn sm danger" onClick={() => setDeleting(true)}>🗑 {tr('deleteTask')}</button>
          )}
          {deleteErr && <div className="hint" style={{ color: 'var(--danger)' }}>{deleteErr}</div>}
        </div>
      )}

      {done && (
        <div className="hint" style={{ marginTop: 12 }}>
          🔒 {tr('doneLockedNote')}
          {task.approvedBy && <> — {tr('approvedOn')} {tr('by')} <b>{userName(task.approvedBy, lang)}</b> {task.approvedAt ? timeAgo(task.approvedAt, lang) : ''}</>}
        </div>
      )}

      <div className="section-title">{tr('taskUpdates')}</div>
      {(task.comments || []).map((c, i) => (
        <div key={i} className="comment">
          <Avatar id={c.by} sm />
          <div className="bubble">
            <div className="meta"><b>{userName(c.by, lang)}</b> · {timeAgo(c.at, lang)}</div>
            {c.text[lang]}
          </div>
        </div>
      ))}
      {(task.comments || []).length === 0 && <div className="muted" style={{ marginBottom: 10 }}>—</div>}
      {!done && (
        <div className="row">
          <input className="input" placeholder={tr('writeUpdate')} value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && text.trim()) { taskComment(proj.id, task.id, text.trim()); setText(''); } }} />
          <button className="btn primary sm" disabled={!text.trim()}
            onClick={() => { taskComment(proj.id, task.id, text.trim()); setText(''); }}>{tr('post')}</button>
        </div>
      )}
    </Modal>
  );
}

/* --------------------------- project governance --------------------------
   Risks, Issues, Actions, Decisions, Change Requests — five same-shaped
   CRUD entities (title/description, owner, status, dates), each a small
   panel with an add modal, following the Documents panel's plain-list
   style (not the heavier Escalation Log thread pattern, since these
   don't have a comment thread). */

const RISK_LEVELS = ['low', 'medium', 'high'];
const ISSUE_SEVERITIES = ['low', 'medium', 'high', 'critical'];
const ACTION_PRIORITIES = ['low', 'medium', 'high'];
// Reuses the existing sla-ok/sla-risk/sla-breach badge palette rather than
// inventing new CSS — same low/medium/high (/critical) severity language
// as everywhere else in the app.
const LEVEL_BADGE = { low: 'sla-ok', medium: 'sla-risk', high: 'sla-breach', critical: 'sla-breach' };

function AddRiskModal({ project, onClose }) {
  const { tr, createRisk } = useStore();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [probability, setProbability] = useState('medium');
  const [impact, setImpact] = useState('medium');
  const [ownerId, setOwnerId] = useState(null);
  const [mitigation, setMitigation] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async () => {
    setBusy(true); setErr('');
    try {
      await createRisk(project.id, { title: title.trim(), description: description.trim() || null, probability, impact, ownerId, mitigation: mitigation.trim() || null });
      onClose();
    } catch (ex) { setErr(ex.message); setBusy(false); }
  };

  return (
    <Modal title={`⚠️ ${tr('addRisk')}`} onClose={onClose}>
      <label className="fld">{tr('title')}</label>
      <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
      <label className="fld">{tr('description')}</label>
      <textarea className="input" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
      <div className="grid2b" style={{ marginTop: 0 }}>
        <div>
          <label className="fld">{tr('probability')}</label>
          <select className="select" value={probability} onChange={(e) => setProbability(e.target.value)}>
            {RISK_LEVELS.map((l) => <option key={l} value={l}>{tr(`level_${l}`)}</option>)}
          </select>
        </div>
        <div>
          <label className="fld">{tr('impact')}</label>
          <select className="select" value={impact} onChange={(e) => setImpact(e.target.value)}>
            {RISK_LEVELS.map((l) => <option key={l} value={l}>{tr(`level_${l}`)}</option>)}
          </select>
        </div>
      </div>
      <label className="fld">{tr('owner')}</label>
      <UserPicker value={ownerId} onChange={setOwnerId} placeholder={tr('selectUser')} />
      <label className="fld">{tr('mitigation')}</label>
      <textarea className="input" rows={2} value={mitigation} onChange={(e) => setMitigation(e.target.value)} />
      {err && <div className="hint" style={{ color: 'var(--danger)', marginTop: 8 }}>{err}</div>}
      <div className="modal-actions">
        <button className="btn" onClick={onClose} disabled={busy}>{tr('cancel')}</button>
        <button className="btn primary" disabled={busy || !title.trim()} onClick={submit}>{busy ? '…' : tr('save')}</button>
      </div>
    </Modal>
  );
}

function AddIssueModal({ project, onClose }) {
  const { tr, createIssue } = useStore();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState('medium');
  const [ownerId, setOwnerId] = useState(null);
  const [dueDate, setDueDate] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async () => {
    setBusy(true); setErr('');
    try {
      await createIssue(project.id, { title: title.trim(), description: description.trim() || null, severity, ownerId, dueDate: dueDate || null });
      onClose();
    } catch (ex) { setErr(ex.message); setBusy(false); }
  };

  return (
    <Modal title={`🐞 ${tr('addIssue')}`} onClose={onClose}>
      <label className="fld">{tr('title')}</label>
      <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
      <label className="fld">{tr('description')}</label>
      <textarea className="input" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
      <div className="grid2b" style={{ marginTop: 0 }}>
        <div>
          <label className="fld">{tr('severity')}</label>
          <select className="select" value={severity} onChange={(e) => setSeverity(e.target.value)}>
            {ISSUE_SEVERITIES.map((s) => <option key={s} value={s}>{tr(`level_${s}`)}</option>)}
          </select>
        </div>
        <div>
          <label className="fld">📅 {tr('dueDate')}</label>
          <input className="input" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
        </div>
      </div>
      <label className="fld">{tr('owner')}</label>
      <UserPicker value={ownerId} onChange={setOwnerId} placeholder={tr('selectUser')} />
      {err && <div className="hint" style={{ color: 'var(--danger)', marginTop: 8 }}>{err}</div>}
      <div className="modal-actions">
        <button className="btn" onClick={onClose} disabled={busy}>{tr('cancel')}</button>
        <button className="btn primary" disabled={busy || !title.trim()} onClick={submit}>{busy ? '…' : tr('save')}</button>
      </div>
    </Modal>
  );
}

function AddActionModal({ project, onClose }) {
  const { tr, createAction } = useStore();
  const [action, setAction] = useState('');
  const [ownerId, setOwnerId] = useState(null);
  const [dueDate, setDueDate] = useState('');
  const [priority, setPriority] = useState('medium');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async () => {
    setBusy(true); setErr('');
    try {
      await createAction(project.id, { action: action.trim(), ownerId, dueDate: dueDate || null, priority });
      onClose();
    } catch (ex) { setErr(ex.message); setBusy(false); }
  };

  return (
    <Modal title={`✅ ${tr('addAction')}`} onClose={onClose}>
      <label className="fld">{tr('action')}</label>
      <input className="input" value={action} onChange={(e) => setAction(e.target.value)} />
      <div className="grid2b" style={{ marginTop: 0 }}>
        <div>
          <label className="fld">{tr('priority')}</label>
          <select className="select" value={priority} onChange={(e) => setPriority(e.target.value)}>
            {ACTION_PRIORITIES.map((p) => <option key={p} value={p}>{tr(`level_${p}`)}</option>)}
          </select>
        </div>
        <div>
          <label className="fld">📅 {tr('dueDate')}</label>
          <input className="input" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
        </div>
      </div>
      <label className="fld">{tr('owner')}</label>
      <UserPicker value={ownerId} onChange={setOwnerId} placeholder={tr('selectUser')} />
      {err && <div className="hint" style={{ color: 'var(--danger)', marginTop: 8 }}>{err}</div>}
      <div className="modal-actions">
        <button className="btn" onClick={onClose} disabled={busy}>{tr('cancel')}</button>
        <button className="btn primary" disabled={busy || !action.trim()} onClick={submit}>{busy ? '…' : tr('save')}</button>
      </div>
    </Modal>
  );
}

function AddDecisionModal({ project, onClose }) {
  const { tr, createDecision } = useStore();
  const [decision, setDecision] = useState('');
  const [decidedOn, setDecidedOn] = useState(() => new Date().toISOString().slice(0, 10));
  const [makerId, setMakerId] = useState(null);
  const [rationale, setRationale] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async () => {
    setBusy(true); setErr('');
    try {
      await createDecision(project.id, { decision: decision.trim(), decidedOn, decisionMakerId: makerId, rationale: rationale.trim() || null });
      onClose();
    } catch (ex) { setErr(ex.message); setBusy(false); }
  };

  return (
    <Modal title={`🧭 ${tr('addDecision')}`} onClose={onClose}>
      <label className="fld">{tr('decision')}</label>
      <input className="input" value={decision} onChange={(e) => setDecision(e.target.value)} />
      <label className="fld">📅 {tr('decidedOn')}</label>
      <input className="input" type="date" value={decidedOn} onChange={(e) => setDecidedOn(e.target.value)} />
      <label className="fld">{tr('decisionMaker')}</label>
      <UserPicker value={makerId} onChange={setMakerId} placeholder={tr('selectUser')} />
      <label className="fld">{tr('rationale')}</label>
      <textarea className="input" rows={2} value={rationale} onChange={(e) => setRationale(e.target.value)} />
      {err && <div className="hint" style={{ color: 'var(--danger)', marginTop: 8 }}>{err}</div>}
      <div className="modal-actions">
        <button className="btn" onClick={onClose} disabled={busy}>{tr('cancel')}</button>
        <button className="btn primary" disabled={busy || !decision.trim()} onClick={submit}>{busy ? '…' : tr('save')}</button>
      </div>
    </Modal>
  );
}

function AddChangeRequestModal({ project, onClose }) {
  const { tr, createChangeRequest } = useStore();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [reason, setReason] = useState('');
  const [scopeImpact, setScopeImpact] = useState('');
  const [scheduleImpact, setScheduleImpact] = useState('');
  const [costImpact, setCostImpact] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async () => {
    setBusy(true); setErr('');
    try {
      await createChangeRequest(project.id, {
        title: title.trim(), description: description.trim() || null, reason: reason.trim() || null,
        scopeImpact: scopeImpact.trim() || null, scheduleImpact: scheduleImpact.trim() || null, costImpact: costImpact.trim() || null,
      });
      onClose();
    } catch (ex) { setErr(ex.message); setBusy(false); }
  };

  return (
    <Modal title={`🔁 ${tr('addChangeRequest')}`} onClose={onClose}>
      <label className="fld">{tr('title')}</label>
      <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
      <label className="fld">{tr('description')}</label>
      <textarea className="input" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
      <label className="fld">{tr('reason')}</label>
      <textarea className="input" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
      <div className="grid2b" style={{ marginTop: 0 }}>
        <div>
          <label className="fld">{tr('scopeImpact')}</label>
          <input className="input" value={scopeImpact} onChange={(e) => setScopeImpact(e.target.value)} />
        </div>
        <div>
          <label className="fld">{tr('scheduleImpact')}</label>
          <input className="input" value={scheduleImpact} onChange={(e) => setScheduleImpact(e.target.value)} />
        </div>
      </div>
      <label className="fld">{tr('costImpact')}</label>
      <input className="input" value={costImpact} onChange={(e) => setCostImpact(e.target.value)} />
      {err && <div className="hint" style={{ color: 'var(--danger)', marginTop: 8 }}>{err}</div>}
      <div className="modal-actions">
        <button className="btn" onClick={onClose} disabled={busy}>{tr('cancel')}</button>
        <button className="btn primary" disabled={busy || !title.trim()} onClick={submit}>{busy ? '…' : tr('save')}</button>
      </div>
    </Modal>
  );
}

function AddPhaseModal({ project, onClose }) {
  const { tr, addPhase } = useStore();
  const [nameEn, setNameEn] = useState('');
  const [nameAr, setNameAr] = useState('');
  const [plannedStart, setPlannedStart] = useState('');
  const [plannedEnd, setPlannedEnd] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async () => {
    setBusy(true); setErr('');
    try {
      await addPhase(project.id, { nameEn: nameEn.trim(), nameAr: nameAr.trim(), plannedStart: plannedStart || null, plannedEnd: plannedEnd || null });
      onClose();
    } catch (ex) { setErr(ex.message); setBusy(false); }
  };

  return (
    <Modal title={`🧩 ${tr('addPhase')}`} onClose={onClose}>
      <div className="grid2b" style={{ marginTop: 0 }}>
        <div>
          <label className="fld">{tr('title')} (EN)</label>
          <input className="input" value={nameEn} onChange={(e) => setNameEn(e.target.value)} />
        </div>
        <div>
          <label className="fld">{tr('title')} (AR)</label>
          <input className="input" dir="rtl" value={nameAr} onChange={(e) => setNameAr(e.target.value)} />
        </div>
      </div>
      <div className="grid2b" style={{ marginTop: 0 }}>
        <div>
          <label className="fld">📅 {tr('plannedStart')}</label>
          <input className="input" type="date" value={plannedStart} onChange={(e) => setPlannedStart(e.target.value)} />
        </div>
        <div>
          <label className="fld">📅 {tr('plannedEnd')}</label>
          <input className="input" type="date" value={plannedEnd} onChange={(e) => setPlannedEnd(e.target.value)} />
        </div>
      </div>
      {err && <div className="hint" style={{ color: 'var(--danger)', marginTop: 8 }}>{err}</div>}
      <div className="modal-actions">
        <button className="btn" onClick={onClose} disabled={busy}>{tr('cancel')}</button>
        <button className="btn primary" disabled={busy || !nameEn.trim()} onClick={submit}>{busy ? '…' : tr('save')}</button>
      </div>
    </Modal>
  );
}

// One reusable panel body — renders a badge-tagged list plus an "＋ Add"
// trigger, used identically by all five governance sections below;
// per-row content is entity-specific (passed as renderRow).
function GovernanceSection({ icon, title, items, addLabel, onAdd, renderRow, emptyLabel }) {
  return (
    <div className="panel glass" style={{ marginTop: 16 }}>
      <div className="panel-head">
        <h3>{icon} {title} ({items.length})</h3>
        <span style={{ flex: 1 }} />
        <button className="btn sm ghost" onClick={onAdd}>＋ {addLabel}</button>
      </div>
      {items.length === 0 && <div className="empty">{emptyLabel}</div>}
      {items.map((item) => (
        <div key={item.id} style={{ padding: '10px 0', borderTop: '1px solid var(--hairline)' }}>
          {renderRow(item)}
        </div>
      ))}
    </div>
  );
}

function Board() {
  const { id } = useParams();
  const nav = useNavigate();
  const {
    tr, lang, user, projects, moveTask, addTask, escalateProject,
    assignEscalation, commentOnEscalation, resolveEscalation,
    addProjectDocument, openProjectDocument, canAccessProjectDocs,
    updateRisk, updateIssue, updateAction, submitChangeRequest, implementChangeRequest,
    updatePhase, removePhase,
  } = useStore();
  const project = projects.find((p) => p.id === Number(id));
  // Owner-only (or admin) — not the broader governance-role list used for
  // creation. Must be evaluated after the project loads to know who owns it.
  const canEdit = !!project && (project.owner === user.id || user.role === 'admin');
  const [editing, setEditing] = useState(false);
  const [deletingProject, setDeletingProject] = useState(false);
  const [dragId, setDragId] = useState(null);
  const [over, setOver] = useState(null);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [est, setEst] = useState('');
  const [estHours, setEstHours] = useState('');
  // Due date pre-fills to today so the common case is one less field to fill;
  // still freely editable.
  const [due, setDue] = useState(() => new Date().toISOString().slice(0, 10));
  const [assignee, setAssignee] = useState(user.id);
  const [openTask, setOpenTask] = useState(null);
  const [escalating, setEscalating] = useState(false);
  const [escReason, setEscReason] = useState('');
  const [escTo, setEscTo] = useState(USERS.find((u) => u.id === WORKFLOW_APPROVER)?.email || '');
  const [escCc, setEscCc] = useState('');
  const [escAssignedTo, setEscAssignedTo] = useState(null);
  const [sent, setSent] = useState(false);
  const [escCommentDrafts, setEscCommentDrafts] = useState({});
  const [escAssigning, setEscAssigning] = useState(null); // escalation id currently showing the assign picker
  const [escAssignPick, setEscAssignPick] = useState(null);
  const [docUploading, setDocUploading] = useState(false);
  const [docErr, setDocErr] = useState('');
  const docFileRef = React.useRef(null);
  const [creatingTicket, setCreatingTicket] = useState(false);
  const [addingRisk, setAddingRisk] = useState(false);
  const [addingIssue, setAddingIssue] = useState(false);
  const [addingAction, setAddingAction] = useState(false);
  const [addingDecision, setAddingDecision] = useState(false);
  const [addingChange, setAddingChange] = useState(false);
  const [addingPhase, setAddingPhase] = useState(false);
  const [taskPhaseId, setTaskPhaseId] = useState(null);
  if (!project) return null;

  const health = projectHealth(project);
  const colKey = { backlog: 'backlog', todo: 'todo', in_progress: 'inProgress', review: 'review', done: 'done' };
  const canEscalate = ['admin', 'dept_head', 'agent'].includes(user.role) && project.status !== 'completed';

  return (
    <div>
      <div className="row" style={{ marginBottom: 16, flexWrap: 'wrap' }}>
        <button className="iconbtn" onClick={() => nav('/projects')}>{document.dir === 'rtl' ? '→' : '←'}</button>
        <div>
          <div className="row" style={{ flexWrap: 'wrap' }}>
            <h2 style={{ fontSize: 18 }}>{project.name[lang]}</h2>
            {project.legacy && <span className="ktag">#{project.legacy}</span>}
            <span className="badge st_triage">{programName(project.program, lang)}</span>
            {project.level && <span className="badge st_new">{project.level}</span>}
            <ProjPriorityBadge p={project.priority} />
            <span className={`badge h_${health}`}>{tr(`h_${health}`)}</span>
            <span className="badge st_in_progress">{tr(`ps_${project.status}`)}</span>
          </div>
          <div className="muted">
            {project.code} · {deptName(project.dept, lang)} · {tr('owner')}: {userName(project.owner, lang)} ·
            {' '}{tr('stakeholder')}: {project.stakeholder} · {tr('completion')}: {project.completion}%
            {(project.start || project.end) && (
              <> · 📅 {project.start ? project.start.slice(0, 10) : '—'} → {project.end ? project.end.slice(0, 10) : '—'}</>
            )}
          </div>
          {project.delayed && project.delayReason && (
            <div className="hint" style={{ color: 'var(--warn)' }}>⏰ {project.delayReason[lang]}</div>
          )}
        </div>
        <span style={{ flex: 1 }} />
        {canEdit && (
          <button className="btn sm ghost" onClick={() => setEditing(true)}>✎ {tr('edit')}</button>
        )}
        {canEdit && (
          <button className="btn sm danger" onClick={() => setDeletingProject(true)}>🗑 {tr('deleteProject')}</button>
        )}
        {canEscalate && (
          <button className="btn sm danger" onClick={() => { setEscalating(true); setSent(false); }}>🔺 {tr('escalate')}</button>
        )}
        <button className="btn sm ghost" onClick={() => setCreatingTicket(true)}>🎫 {tr('createTicket')}</button>
        <button className="btn primary sm" onClick={() => setAdding(true)}>＋ {tr('addTask')}</button>
      </div>

      {creatingTicket && <NewTicketModal onClose={() => setCreatingTicket(false)} linkedProjectId={project.id} />}
      {editing && <EditProjectModal project={project} onClose={() => setEditing(false)} />}
      {deletingProject && (
        <DeleteProjectModal project={project} onClose={() => setDeletingProject(false)}
          onDeleted={() => nav('/projects')} />
      )}

      <div className="panel glass" style={{ marginBottom: 16 }}>
        <h3>🗓️ {tr('timelineTitle')}</h3>
        <Timeline project={project} />
        <div className="legend">
          {MS_STATES.map((s) => (
            <span key={s}><span className="sw" style={{ background: MS_COLOR[s] }} />{tr(`ms_${s}`)}</span>
          ))}
        </div>
        {project.tasks.some((tk) => tk.overdue) && (
          <div className="hint" style={{ color: 'var(--warn)' }}>
            ⏰ {project.tasks.filter((tk) => tk.overdue).length} {tr('overdueTasksNote')} — {tr('overdueBacklogNote')}
          </div>
        )}
      </div>

      {project.escalations.length > 0 && (
        <div className="panel glass" style={{ marginBottom: 16 }}>
          <h3>🔺 {tr('escalationLog')}</h3>
          {project.escalations.map((e) => {
            const canManage = canEdit; // owner/admin — same authority as assign/resolve on the backend
            const canResolve = user.role === 'admin' || user.id === project.owner || user.id === e.assignedTo;
            const draft = escCommentDrafts[e.id] || '';
            const setDraft = (v) => setEscCommentDrafts((d) => ({ ...d, [e.id]: v }));
            return (
              <div key={e.id} style={{ padding: '10px 0', borderTop: '1px solid rgba(28,28,46,0.06)' }}>
                <div className="row" style={{ flexWrap: 'wrap' }}>
                  {e.trigger === 'overdue'
                    ? <span className="ktag">⏰ {tr('autoEscalated')}</span>
                    : (<><Avatar id={e.by} sm /><b style={{ fontSize: 12.5 }}>{userName(e.by, lang)}</b></>)}
                  {e.state === 'open'
                    ? <span className="badge sla-breach">{tr('escalated')}</span>
                    : <span className="badge sla-ok">✓ {tr('resolved')}</span>}
                  <span style={{ flex: 1 }} />
                  <span className="muted">{timeAgo(e.at, lang)}</span>
                </div>
                <div style={{ fontSize: 13, color: 'var(--ink-2)', marginTop: 5 }}>{e.reason[lang]}</div>
                {e.to && <div className="muted" style={{ marginTop: 3 }}>✉️ {e.to}{e.cc ? ` · CC: ${e.cc}` : ''}</div>}

                <div className="row" style={{ marginTop: 8, flexWrap: 'wrap' }}>
                  {e.assignedTo ? (
                    <span className="ktag">👤 {tr('assignedTo')}: {userName(e.assignedTo, lang)}</span>
                  ) : (
                    <span className="ktag">{tr('unassigned')}</span>
                  )}
                  {canManage && e.state === 'open' && (
                    <button className="btn sm ghost" onClick={() => { setEscAssigning(e.id); setEscAssignPick(e.assignedTo || user.id); }}>
                      {tr('assign')}
                    </button>
                  )}
                  {canResolve && e.state === 'open' && (
                    <button className="btn sm ok" onClick={() => resolveEscalation(e.id)}>✓ {tr('resolveEscalationAction')}</button>
                  )}
                </div>
                {e.state === 'closed' && e.resolvedBy && (
                  <div className="muted" style={{ marginTop: 4, fontSize: 11.5 }}>
                    {tr('resolvedBy')} {userName(e.resolvedBy, lang)} · {timeAgo(e.resolvedAt, lang)}
                  </div>
                )}

                {escAssigning === e.id && (
                  <div className="row" style={{ marginTop: 8 }}>
                    <UserPicker value={escAssignPick} onChange={setEscAssignPick} allowEmpty={false} />
                    <button className="btn primary sm" onClick={() => { assignEscalation(e.id, escAssignPick); setEscAssigning(null); }}>
                      {tr('save')}
                    </button>
                    <button className="btn sm ghost" onClick={() => setEscAssigning(null)}>{tr('cancel')}</button>
                  </div>
                )}

                <div style={{ marginTop: 10 }}>
                  {e.comments.map((c, i) => (
                    <div key={i} className="comment">
                      <Avatar id={c.by} sm />
                      <div className="bubble">
                        <div className="meta"><b>{userName(c.by, lang)}</b> · {timeAgo(c.at, lang)}</div>
                        {c.text[lang]}
                      </div>
                    </div>
                  ))}
                  {e.state === 'open' && (
                    <div className="row" style={{ marginTop: 6 }}>
                      <input className="input" placeholder={tr('writeComment')} value={draft}
                        onChange={(ev) => setDraft(ev.target.value)}
                        onKeyDown={(ev) => { if (ev.key === 'Enter' && draft.trim()) { commentOnEscalation(e.id, draft.trim()); setDraft(''); } }} />
                      <button className="btn primary sm" disabled={!draft.trim()}
                        onClick={() => { commentOnEscalation(e.id, draft.trim()); setDraft(''); }}>{tr('post')}</button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="panel glass" style={{ marginTop: 16 }}>
        <div className="panel-head">
          <h3>🧩 {tr('phasesWbs')} ({project.phases.length})</h3>
          <span style={{ flex: 1 }} />
          {canEdit && <button className="btn sm ghost" onClick={() => setAddingPhase(true)}>＋ {tr('addPhase')}</button>}
        </div>
        {project.phases.length === 0 && <div className="empty">{tr('noPhases')}</div>}
        {[...project.phases].sort((a, b) => a.sequence - b.sequence).map((ph) => {
          const taskCount = project.tasks.filter((t) => t.phaseId === ph.id).length;
          return (
            <div key={ph.id} className="row" style={{ padding: '9px 0', borderTop: '1px solid var(--hairline)', flexWrap: 'wrap' }}>
              <span className="ktag">{ph.sequence}</span>
              <b style={{ fontSize: 13, flex: 1 }}>{ph.name[lang]}</b>
              <span className="muted" style={{ fontSize: 12 }}>{taskCount} {tr('tasksWord')}</span>
              <span className={`badge ${ph.status === 'completed' ? 'sla-ok' : ph.status === 'in_progress' ? 'st_in_progress' : 'h_grey'}`}>
                {tr(`phaseStatus_${ph.status}`)}
              </span>
              {(ph.start || ph.end) && (
                <span className="muted" style={{ fontSize: 11.5 }}>
                  📅 {ph.start ? fmtDate(ph.start, lang) : '—'} → {ph.end ? fmtDate(ph.end, lang) : '—'}
                </span>
              )}
              {canEdit && (
                <>
                  {ph.status !== 'completed' && (
                    <button className="btn sm ghost" onClick={() => updatePhase(ph.id, { status: ph.status === 'not_started' ? 'in_progress' : 'completed' })}>
                      {ph.status === 'not_started' ? tr('start') : tr('markComplete')}
                    </button>
                  )}
                  <button className="btn sm danger" onClick={() => removePhase(ph.id)}>✕</button>
                </>
              )}
            </div>
          );
        })}
      </div>

      <div className="kanban">
        {BOARD_COLS.map((col) => {
          const cards = project.tasks.filter((t) => t.col === col);
          return (
            <div key={col} className={`kcol glass${over === col ? ' drag-over' : ''}`}
              onDragOver={(e) => { e.preventDefault(); setOver(col); }}
              onDragLeave={() => setOver(null)}
              onDrop={() => { if (dragId != null) moveTask(project.id, dragId, col); setDragId(null); setOver(null); }}>
              <h4>{tr(colKey[col])}<span className="kcount">{cards.length}</span></h4>
              {cards.map((t) => (
                <div key={t.id} draggable={t.col !== 'done'}
                  className={`kcard${dragId === t.id ? ' dragging' : ''}`}
                  style={t.col === 'done' ? { cursor: 'pointer', opacity: 0.85 } : undefined}
                  onClick={() => setOpenTask(t.id)}
                  onDragStart={() => setDragId(t.id)} onDragEnd={() => setDragId(null)}>
                  <div className="kt">{t.col === 'done' && '🔒 '}{t.title[lang]}</div>
                  <div className="km" style={{ flexWrap: 'wrap' }}>
                    {t.phaseId && (() => {
                      const ph = project.phases.find((p) => p.id === t.phaseId);
                      return ph ? <span className="ktag">🧩 {ph.sequence} · {ph.name[lang]}</span> : null;
                    })()}
                    {t.fromTicket && <span className="ktag">🎫 {t.fromTicket}</span>}
                    {t.due && (
                      <span className={t.overdue ? 'badge sla-breach' : 'ktag'}>
                        {t.overdue ? '⏰ ' : '📅 '}{fmtDate(t.due, lang)}
                      </span>
                    )}
                    {(t.est || t.estHours) && (
                      <span className="ktag">
                        ⏱ {t.est ? `${t.est}${lang === 'ar' ? 'ي' : 'd'}` : ''}
                        {t.est && t.estHours ? ' ' : ''}
                        {t.estHours ? `${t.estHours}${lang === 'ar' ? 'س' : 'h'}` : ''}
                      </span>
                    )}
                    {(t.comments || []).length > 0 && <span className="ktag">💬 {t.comments.length}</span>}
                    {t.assignee && <Avatar id={t.assignee} sm />}
                  </div>
                </div>
              ))}
            </div>
          );
        })}
      </div>

      <div className="panel glass" style={{ marginTop: 16 }}>
        <h3>📎 {tr('documents')}</h3>
        {project.documents.length > 0 ? (
          <div className="row" style={{ flexWrap: 'wrap' }}>
            {project.documents.map((d) => (
              <span key={d.id} className="att-chip" role="group">
                <span>{d.type?.includes('pdf') ? '📄' : d.type?.startsWith('image/') ? '🖼️' : '📎'}</span>
                <button type="button" className="att-chip" title={tr('download')}
                  style={{ border: 'none', background: 'transparent', padding: 0 }}
                  onClick={() => openProjectDocument(project.id, d.id, d.name)}>
                  {d.name}
                </button>
                <span className="att-size">{(d.size / 1024).toFixed(0)} KB</span>
              </span>
            ))}
          </div>
        ) : (
          <div className="empty">{tr('noDocuments')}</div>
        )}
        {canAccessProjectDocs(project) && (
          <>
            <input ref={docFileRef} type="file" multiple style={{ display: 'none' }}
              onChange={async (e) => {
                const picked = [...e.target.files];
                e.target.value = '';
                setDocUploading(true); setDocErr('');
                for (const f of picked) {
                  try { await addProjectDocument(project.id, f); }
                  catch (ex) { setDocErr(`${tr('attachmentFailed')}: ${f.name} — ${ex.message}`); }
                }
                setDocUploading(false);
              }} />
            <button className="btn sm ghost" style={{ marginTop: 8 }} disabled={docUploading}
              onClick={() => docFileRef.current?.click()}>
              📎 {docUploading ? tr('uploading') : tr('addAttachment')}
            </button>
            <div className="hint">{tr('attachmentLimits')}</div>
            {docErr && <div className="hint" style={{ color: 'var(--danger)' }}>{docErr}</div>}
          </>
        )}
      </div>

      <GovernanceSection icon="⚠️" title={tr('risks')} items={project.risks} addLabel={tr('addRisk')}
        onAdd={() => setAddingRisk(true)} emptyLabel={tr('noRisks')}
        renderRow={(r) => (
          <>
            <div className="row" style={{ flexWrap: 'wrap' }}>
              <b style={{ fontSize: 13, flex: 1 }}>{r.title}</b>
              <span className={`badge ${LEVEL_BADGE[r.probability]}`}>{tr('probability')}: {tr(`level_${r.probability}`)}</span>
              <span className={`badge ${LEVEL_BADGE[r.impact]}`}>{tr('impact')}: {tr(`level_${r.impact}`)}</span>
              <span className={`badge ${r.status === 'closed' ? 'st_closed' : r.status === 'mitigated' ? 'sla-ok' : 'sla-risk'}`}>
                {tr(`riskStatus_${r.status}`)}
              </span>
            </div>
            {r.description && <div className="muted" style={{ marginTop: 4, fontSize: 12.5 }}>{r.description}</div>}
            <div className="row" style={{ marginTop: 6, flexWrap: 'wrap' }}>
              <Avatar id={r.owner} sm /><span className="muted" style={{ fontSize: 12 }}>{userName(r.owner, lang)}</span>
              <span style={{ flex: 1 }} />
              {canEdit && r.status !== 'closed' && (
                <>
                  {r.status === 'open' && (
                    <button className="btn sm ghost" onClick={() => updateRisk(r.id, { status: 'mitigated' })}>{tr('markMitigated')}</button>
                  )}
                  <button className="btn sm ghost" onClick={() => updateRisk(r.id, { status: 'closed' })}>{tr('close')}</button>
                </>
              )}
            </div>
          </>
        )} />

      <GovernanceSection icon="🐞" title={tr('issues')} items={project.issues} addLabel={tr('addIssue')}
        onAdd={() => setAddingIssue(true)} emptyLabel={tr('noIssues')}
        renderRow={(i) => (
          <>
            <div className="row" style={{ flexWrap: 'wrap' }}>
              <b style={{ fontSize: 13, flex: 1 }}>{i.title}</b>
              <span className={`badge ${LEVEL_BADGE[i.severity]}`}>{tr(`level_${i.severity}`)}</span>
              {i.due && <span className="ktag">📅 {fmtDate(i.due, lang)}</span>}
              <span className={`badge ${['resolved', 'closed'].includes(i.status) ? 'sla-ok' : 'sla-risk'}`}>{tr(`issueStatus_${i.status}`)}</span>
            </div>
            {i.description && <div className="muted" style={{ marginTop: 4, fontSize: 12.5 }}>{i.description}</div>}
            <div className="row" style={{ marginTop: 6, flexWrap: 'wrap' }}>
              <Avatar id={i.owner} sm /><span className="muted" style={{ fontSize: 12 }}>{userName(i.owner, lang)}</span>
              <span style={{ flex: 1 }} />
              {canEdit && !['resolved', 'closed'].includes(i.status) && (
                <button className="btn sm ok" onClick={() => updateIssue(i.id, { status: 'resolved' })}>✓ {tr('resolve')}</button>
              )}
            </div>
          </>
        )} />

      <GovernanceSection icon="✅" title={tr('actions')} items={project.actions} addLabel={tr('addAction')}
        onAdd={() => setAddingAction(true)} emptyLabel={tr('noActions')}
        renderRow={(a) => (
          <>
            <div className="row" style={{ flexWrap: 'wrap' }}>
              <b style={{ fontSize: 13, flex: 1, textDecoration: a.status === 'done' ? 'line-through' : 'none' }}>{a.action}</b>
              <span className={`badge ${LEVEL_BADGE[a.priority]}`}>{tr(`level_${a.priority}`)}</span>
              {a.due && <span className="ktag">📅 {fmtDate(a.due, lang)}</span>}
            </div>
            <div className="row" style={{ marginTop: 6, flexWrap: 'wrap' }}>
              <Avatar id={a.owner} sm /><span className="muted" style={{ fontSize: 12 }}>{userName(a.owner, lang)}</span>
              <span style={{ flex: 1 }} />
              {canEdit && !['done', 'cancelled'].includes(a.status) && (
                <button className="btn sm ok" onClick={() => updateAction(a.id, { status: 'done' })}>✓ {tr('markDone')}</button>
              )}
            </div>
          </>
        )} />

      <GovernanceSection icon="🧭" title={tr('decisions')} items={project.decisions} addLabel={tr('addDecision')}
        onAdd={() => setAddingDecision(true)} emptyLabel={tr('noDecisions')}
        renderRow={(d) => (
          <>
            <div className="row" style={{ flexWrap: 'wrap' }}>
              <b style={{ fontSize: 13, flex: 1 }}>{d.decision}</b>
              <span className="muted">{fmtDate(d.decidedOn, lang)}</span>
            </div>
            {d.rationale && <div className="muted" style={{ marginTop: 4, fontSize: 12.5 }}>{d.rationale}</div>}
            <div className="row" style={{ marginTop: 6 }}>
              <Avatar id={d.maker} sm /><span className="muted" style={{ fontSize: 12 }}>{userName(d.maker, lang)}</span>
            </div>
          </>
        )} />

      <GovernanceSection icon="🔁" title={tr('changeRequests')} items={project.changes} addLabel={tr('addChangeRequest')}
        onAdd={() => setAddingChange(true)} emptyLabel={tr('noChangeRequests')}
        renderRow={(c) => (
          <>
            <div className="row" style={{ flexWrap: 'wrap' }}>
              <b style={{ fontSize: 13, flex: 1 }}>{c.title}</b>
              <span className={`badge ${c.status === 'approved' || c.status === 'implemented' ? 'sla-ok' : c.status === 'rejected' ? 'sla-breach' : 'sla-risk'}`}>
                {tr(`changeStatus_${c.status}`)}
              </span>
            </div>
            {c.description && <div className="muted" style={{ marginTop: 4, fontSize: 12.5 }}>{c.description}</div>}
            <div className="row" style={{ marginTop: 6, flexWrap: 'wrap' }}>
              <Avatar id={c.requestedBy} sm /><span className="muted" style={{ fontSize: 12 }}>{userName(c.requestedBy, lang)}</span>
              <span style={{ flex: 1 }} />
              {canEdit && c.status === 'draft' && (
                <button className="btn sm ghost" onClick={() => submitChangeRequest(c.id)}>{tr('submitForApproval')}</button>
              )}
              {canEdit && c.status === 'approved' && (
                <button className="btn sm ok" onClick={() => implementChangeRequest(c.id)}>✓ {tr('markImplemented')}</button>
              )}
            </div>
          </>
        )} />

      {addingRisk && <AddRiskModal project={project} onClose={() => setAddingRisk(false)} />}
      {addingIssue && <AddIssueModal project={project} onClose={() => setAddingIssue(false)} />}
      {addingAction && <AddActionModal project={project} onClose={() => setAddingAction(false)} />}
      {addingDecision && <AddDecisionModal project={project} onClose={() => setAddingDecision(false)} />}
      {addingChange && <AddChangeRequestModal project={project} onClose={() => setAddingChange(false)} />}
      {addingPhase && <AddPhaseModal project={project} onClose={() => setAddingPhase(false)} />}

      {escalating && (
        <Modal title={`🔺 ${tr('escalateTitle')}`} sub={`${project.name[lang]} (${project.code})`} onClose={() => setEscalating(false)}>
          {sent ? (
            <div className="row" style={{ marginTop: 16 }}>
              <span className="badge sla-ok">✓ {tr('escalationSent')}</span>
            </div>
          ) : (
            <>
              <div className="grid2b" style={{ marginTop: 0 }}>
                <div>
                  <label className="fld">{tr('emailTo')}</label>
                  <input className="input" type="email" value={escTo} onChange={(e) => setEscTo(e.target.value)} />
                </div>
                <div>
                  <label className="fld">{tr('emailCC')}</label>
                  <input className="input" placeholder="a@example.com, b@example.com" value={escCc} onChange={(e) => setEscCc(e.target.value)} />
                </div>
              </div>
              <label className="fld">{tr('escalateReason')}</label>
              <textarea className="input" rows={4} autoFocus value={escReason} onChange={(e) => setEscReason(e.target.value)} />
              <label className="fld">{tr('assignTo')}</label>
              <UserPicker value={escAssignedTo} onChange={setEscAssignedTo} placeholder={tr('unassigned')} />
              <div className="modal-actions">
                <button className="btn" onClick={() => setEscalating(false)}>{tr('cancel')}</button>
                <button className="btn danger" disabled={!escReason.trim() || !escTo.trim()}
                  onClick={() => {
                    escalateProject(project.id, {
                      reason: escReason.trim(), to: escTo.trim(), cc: escCc.trim(), assignedTo: escAssignedTo,
                    });
                    setEscReason(''); setEscAssignedTo(null); setSent(true);
                  }}>
                  🔺 {tr('escalate')}
                </button>
              </div>
            </>
          )}
        </Modal>
      )}

      {adding && (
        <div className="overlay" onClick={() => setAdding(false)}>
          <div className="modal glass glass-strong" onClick={(e) => e.stopPropagation()}>
            <h2>{tr('addTask')}</h2>
            <label className="fld">{tr('taskTitle')}</label>
            <input className="input" autoFocus value={title} onChange={(e) => setTitle(e.target.value)} />
            <label className="fld">{tr('description')}</label>
            <textarea className="input" rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} />
            <div className="grid2b" style={{ marginTop: 0 }}>
              <div>
                <label className="fld">{tr('estDaysLabel')}</label>
                <input className="input" type="number" min="0" placeholder="5" value={est} onChange={(e) => setEst(e.target.value)} />
              </div>
              <div>
                {/* Sub-day remainder alongside days, so "2d 4h" is expressible. */}
                <label className="fld">{tr('estHoursLabel')}</label>
                <input className="input" type="number" min="0" max="23" placeholder="4" value={estHours} onChange={(e) => setEstHours(e.target.value)} />
              </div>
            </div>
            <label className="fld">📅 {tr('dueDate')}</label>
            <input className="input" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
            <label className="fld">{tr('assignTo')}</label>
            <UserPicker value={assignee} onChange={setAssignee} allowEmpty={false} />
            {project.phases.length > 0 && (
              <>
                <label className="fld">🧩 {tr('phase')}</label>
                <select className="select" value={taskPhaseId ?? ''} onChange={(e) => setTaskPhaseId(e.target.value ? Number(e.target.value) : null)}>
                  <option value="">{tr('noPhase')}</option>
                  {[...project.phases].sort((a, b) => a.sequence - b.sequence).map((ph) => (
                    <option key={ph.id} value={ph.id}>{ph.sequence} · {ph.name[lang]}</option>
                  ))}
                </select>
              </>
            )}
            <div className="modal-actions">
              <button className="btn" onClick={() => setAdding(false)}>{tr('cancel')}</button>
              <button className="btn primary" disabled={!title.trim()}
                onClick={() => {
                  addTask(project.id, {
                    title: title.trim(),
                    description: desc.trim() || null,
                    est: est === '' ? null : Number(est),
                    estHours: estHours === '' ? null : Number(estHours),
                    due: due || null, assigneeId: assignee, phaseId: taskPhaseId,
                  });
                  setTitle(''); setDesc(''); setEst(''); setEstHours(''); setTaskPhaseId(null);
                  setDue(new Date().toISOString().slice(0, 10));
                  setAdding(false);
                }}>
                {tr('save')}
              </button>
            </div>
          </div>
        </div>
      )}

      {openTask != null && <TaskModal project={project} taskId={openTask} onClose={() => setOpenTask(null)} />}
    </div>
  );
}

export default function Projects() {
  return (
    <Routes>
      <Route index element={<Portfolio />} />
      <Route path=":id" element={<Board />} />
    </Routes>
  );
}
