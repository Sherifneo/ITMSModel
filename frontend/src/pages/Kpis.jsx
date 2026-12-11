// Per-user KPI rollups. The landing view is two large cards; each opens a
// sub-route with a chart and a table over the same period filter. Every figure
// comes from a live aggregate endpoint — nothing is derived client-side beyond
// percentages of numbers the server already returned.
import React, { useCallback, useEffect, useState } from 'react';
import { Routes, Route, Link } from 'react-router-dom';
import { useStore } from '../store.jsx';
import { BarsH, Sparkline, DonutChart, useChartTheme } from '../charts.jsx';
import { deptName, sectionName } from '../data.js';
import { downloadCsv, csvFilename } from '../csv.js';

const PERIODS = [[30, 'last30'], [90, 'last90'], [180, 'last180'], [365, 'last365']];
const CUSTOM = 'custom';

function pct(n, d) { return d > 0 ? Math.round((n / d) * 100) : 0; }
const num = (v) => Number(v || 0);

// Shared period control: the existing PERIODS dropdown plus a custom option
// that reveals two date inputs. Only a complete from/to pair is sent.
function PeriodFilter({ period, setPeriod, from, setFrom, to, setTo }) {
  const { tr } = useStore();
  return (
    <>
      <select className="select" value={period}
        onChange={(e) => setPeriod(e.target.value === CUSTOM ? CUSTOM : Number(e.target.value))}>
        {PERIODS.map(([d, k]) => <option key={d} value={d}>{tr(k)}</option>)}
        <option value={CUSTOM}>{tr('customRange')}</option>
      </select>
      {period === CUSTOM && (
        <>
          <label className="fld" style={{ margin: 0 }}>{tr('dateFrom')}</label>
          <input className="input" type="date" value={from} max={to || undefined}
            style={{ width: 'auto' }} onChange={(e) => setFrom(e.target.value)} />
          <label className="fld" style={{ margin: 0 }}>{tr('dateTo')}</label>
          <input className="input" type="date" value={to} min={from || undefined}
            style={{ width: 'auto' }} onChange={(e) => setTo(e.target.value)} />
        </>
      )}
    </>
  );
}

// Turns the filter state into query params. A custom range with an incomplete
// pair falls back to the rolling window rather than sending a half-range.
function rangeParams(period, from, to) {
  if (period === CUSTOM) {
    if (from && to) return { from, to };
    return { days: 90 };
  }
  return { days: period };
}

// Loads one per-user report and owns its period state.
function usePerUserReport(fetcher) {
  const [period, setPeriod] = useState(90);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true); setErr('');
    try { setData(await fetcher(rangeParams(period, from, to))); }
    catch (e) { setErr(e.message); }
    finally { setLoading(false); }
    // fetcher is rebuilt each render by the store; the range is the real input.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period, from, to]);

  useEffect(() => { load(); }, [load]);
  return { period, setPeriod, from, setFrom, to, setTo, data, err, loading };
}

// Big, obviously-clickable summary card — the landing affordance. Optional
// trend sparkline (period-over-period shape, not exact values — this is a
// glance affordance, the detail page has the real chart) and a top-3
// leaderboard preview.
function KpiCard({ glyph, title, value, hint, stats, to, trend, leaders }) {
  const { tr } = useStore();
  return (
    <Link to={to} className="panel glass w-6 kpi-card-link"
      style={{ display: 'block', textDecoration: 'none', color: 'inherit', cursor: 'pointer' }}>
      <div className="panel-head"><h3>{glyph} {title}</h3></div>
      <div className="row" style={{ alignItems: 'flex-end', gap: 14 }}>
        <div style={{ fontSize: 44, fontWeight: 800, lineHeight: 1.1, margin: '10px 0 2px' }}>{value}</div>
        {trend?.length > 1 && (
          <div style={{ flex: 1, minWidth: 80, maxWidth: 160, marginBottom: 8 }}>
            <Sparkline data={trend} height={40} />
          </div>
        )}
      </div>
      <div className="panel-sub" style={{ marginBottom: 12 }}>{hint}</div>
      <div className="row" style={{ gap: 18, flexWrap: 'wrap' }}>
        {stats.map((s) => (
          <div key={s.label}>
            <div style={{ fontSize: 18, fontWeight: 700 }}>{s.value}</div>
            <div className="muted" style={{ fontSize: 11.5 }}>{s.label}</div>
          </div>
        ))}
      </div>
      {leaders?.length > 0 && (
        <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--hairline)' }}>
          <div className="muted" style={{ fontSize: 11.5, marginBottom: 6 }}>{tr('kpiTopPerformers')}</div>
          <div className="row" style={{ gap: 14, flexWrap: 'wrap' }}>
            {leaders.map((l, i) => (
              <div key={l.user_id} className="row" style={{ gap: 6 }}>
                <span style={{ fontSize: 13 }}>{['🥇', '🥈', '🥉'][i]}</span>
                <span style={{ fontSize: 12.5, fontWeight: 600 }}>{l.name}</span>
                <span className="muted" style={{ fontSize: 11.5 }}>{l.value}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="hint" style={{ marginTop: 14, fontWeight: 600 }}>{tr('kpiViewDetail')} →</div>
    </Link>
  );
}

// Header shared by both detail views: back link, title, period filter.
function DetailHead({ title, sub, filter }) {
  const { tr } = useStore();
  return (
    <>
      <div className="filters">
        <Link to="/kpis" className="btn sm ghost">← {tr('kpiBack')}</Link>
        <div className="section-title" style={{ margin: 0, flex: 1 }}>{title}</div>
        {filter}
      </div>
      {sub && <div className="hint" style={{ marginBottom: 14 }}>{sub}</div>}
    </>
  );
}

function StateBlock({ loading, err, children }) {
  const { tr } = useStore();
  if (loading) return <div className="panel glass"><div className="empty">{tr('loading')}</div></div>;
  if (err) {
    const denied = /not permitted/i.test(err);
    return (
      <div className="panel glass">
        <div className="empty">⚠️ {denied ? tr('kpiNotPermitted') : `${tr('reportError')} — ${err}`}</div>
      </div>
    );
  }
  return children;
}

const displayName = (r, lang) => (lang === 'ar' ? r.name_ar : r.name_en) || `#${r.user_id}`;

/* ------------------------------ landing view ---------------------------- */
function Overview() {
  const { tr, lang, reports } = useStore();
  const t = useChartTheme();
  const [state, setState] = useState({
    loading: true, err: '', tickets: null, projects: null, sla: null, portfolio: null,
  });

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [tickets, projects, sla, portfolio] = await Promise.all([
          reports.ticketsByUser({ days: 90 }), reports.projectsByUser({ days: 90 }),
          reports.sla(90), reports.portfolio(),
        ]);
        if (alive) setState({ loading: false, err: '', tickets, projects, sla, portfolio });
      } catch (e) {
        if (alive) setState({ loading: false, err: e.message, tickets: null, projects: null, sla: null, portfolio: null });
      }
    })();
    return () => { alive = false; };
    // reports is rebuilt each render by the store; this loads once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Weekly compliance % trend, for the tickets card's sparkline — shape
  // only, no axis labels shown at this size. No equivalent weekly series
  // exists for project tasks, so that card's sparkline is simply omitted
  // rather than fabricated.
  const slaTrend = (state.sla?.trend || [])
    .map((w) => ({ value: w.total > 0 ? Math.round((num(w.met) / num(w.total)) * 100) : 0 }));

  const ticketLeaders = [...(state.tickets?.rows || [])]
    .sort((a, b) => num(b.resolved) - num(a.resolved)).slice(0, 3)
    .map((r) => ({ user_id: r.user_id, name: lang === 'ar' ? r.name_ar : r.name_en || `#${r.user_id}`, value: num(r.resolved) }));
  const projectLeaders = [...(state.projects?.rows || [])]
    .sort((a, b) => num(b.tasks_done) - num(a.tasks_done)).slice(0, 3)
    .map((r) => ({ user_id: r.user_id, name: lang === 'ar' ? r.name_ar : r.name_en || `#${r.user_id}`, value: num(r.tasks_done) }));

  const healthColors = { green: t.ok, amber: t.warn, red: t.danger, grey: t.ink3 };
  const healthData = Object.entries(state.portfolio?.byHealth || {})
    .filter(([, v]) => v > 0)
    .map(([k, v]) => ({ label: tr(`h_${k}`), value: v, color: healthColors[k] }));

  return (
    <div>
      <div className="panel glass kpi-hero">
        <div className="kpi-hero-glyph">🎯</div>
        <div className="kpi-hero-text">
          <h1>{tr('kpis')}</h1>
          <div className="hint">{tr('kpisSubtitle')}</div>
        </div>
      </div>
      <StateBlock loading={state.loading} err={state.err}>
        {state.tickets && state.projects && (
          <div className="wgrid">
            <KpiCard
              glyph="🎫" to="/kpis/tickets" title={tr('kpiTickets')}
              value={num(state.tickets.totals?.resolved)}
              hint={tr('kpiTicketsHint')}
              trend={slaTrend}
              leaders={ticketLeaders}
              stats={[
                { label: tr('closedCount'), value: num(state.tickets.totals?.closed) },
                { label: tr('kpiContributors'), value: num(state.tickets.totals?.contributors) },
                { label: tr('kpiUnassigned'), value: num(state.tickets.totals?.unassigned) },
              ]} />
            <KpiCard
              glyph="📋" to="/kpis/projects" title={tr('kpiProjects')}
              value={num(state.projects.totals?.tasks_done)}
              hint={tr('kpiProjectsHint')}
              leaders={projectLeaders}
              stats={[
                { label: tr('tasksOverdue'), value: num(state.projects.totals?.tasks_overdue) },
                { label: tr('kpiContributors'), value: num(state.projects.totals?.contributors) },
                { label: tr('kpiUnassigned'), value: num(state.projects.totals?.unassigned) },
              ]} />
            {healthData.length > 0 && (
              <div className="panel glass w-12">
                <div className="panel-head"><h3>📊 {tr('portfolioHealth')}</h3></div>
                <DonutChart data={healthData} height={200} />
              </div>
            )}
          </div>
        )}
      </StateBlock>
    </div>
  );
}

/* --------------------------- tickets detail ----------------------------- */
function TicketsDetail() {
  const { tr, lang, reports } = useStore();
  const r = usePerUserReport(reports.ticketsByUser);
  const rows = r.data?.rows || [];
  const chart = rows.slice(0, 10)
    .map((x) => ({ label: displayName(x, lang), value: num(x.resolved) }))
    .filter((x) => x.value > 0);

  return (
    <div>
      <DetailHead title={`🎫 ${tr('kpiTicketsDetail')}`} sub={tr('kpiTicketsHint')}
        filter={<PeriodFilter {...r} />} />
      <StateBlock loading={r.loading && !r.data} err={r.err}>
        <div className="wgrid">
          <div className="panel glass w-4">
            <div className="panel-head"><h3>📊 {tr('kpiPerUserChart')}</h3></div>
            <div className="panel-sub">{tr('resolvedCount')}</div>
            {chart.length === 0 ? <div className="empty">{tr('noData')}</div> : <BarsH data={chart} height={300} />}
          </div>
          <div className="panel glass w-8">
            <div className="panel-head">
              <h3>👥 {tr('kpiTicketsDetail')}</h3>
              <span style={{ flex: 1 }} />
              <button className="btn sm ghost" title={tr('exportCsv')} disabled={!rows.length}
                onClick={() => downloadCsv(csvFilename('sbahc-kpi-tickets'), [
                  [tr('user'), tr('department'), tr('assignedCount'), tr('resolvedCount'), tr('closedCount'), tr('openCount'), tr('slaPercent'), tr('avgResolutionHours')],
                  ...rows.map((x) => [
                    displayName(x, lang), x.section_code ? sectionName(x.section_code, lang) : deptName(x.dept_code, lang),
                    num(x.assigned), num(x.resolved), num(x.closed), num(x.open_count),
                    num(x.resolved) === 0 ? '' : pct(num(x.met), num(x.resolved)),
                    x.avg_resolution_hours == null ? '' : Number(x.avg_resolution_hours),
                  ]),
                ])}>⬇</button>
            </div>
            {rows.length === 0 ? <div className="empty">{tr('noData')}</div> : (
              <table className="tbl">
                <thead>
                  <tr>
                    <th>{tr('user')}</th><th>{tr('department')}</th>
                    <th>{tr('assignedCount')}</th><th>{tr('resolvedCount')}</th>
                    <th>{tr('closedCount')}</th><th>{tr('openCount')}</th>
                    <th>{tr('slaPercent')}</th><th>{tr('avgResolutionHours')}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((x) => {
                    const sla = pct(num(x.met), num(x.resolved));
                    return (
                      <tr key={x.user_id} style={{ cursor: 'default' }}>
                        <td style={{ fontWeight: 600 }}>{displayName(x, lang)}</td>
                        <td>{x.section_code ? sectionName(x.section_code, lang) : deptName(x.dept_code, lang)}</td>
                        <td>{num(x.assigned)}</td>
                        <td style={{ fontWeight: 700 }}>{num(x.resolved)}</td>
                        <td>{num(x.closed)}</td>
                        <td>{num(x.open_count)}</td>
                        <td>
                          {num(x.resolved) === 0 ? '—' : (
                            <span className={`badge ${sla >= 90 ? 'h_green' : sla >= 75 ? 'h_amber' : 'h_red'}`}>{sla}%</span>
                          )}
                        </td>
                        <td>{x.avg_resolution_hours == null ? '—' : `${Number(x.avg_resolution_hours)}${tr('hoursShort')}`}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </StateBlock>
    </div>
  );
}

/* --------------------------- projects detail ---------------------------- */
function ProjectsDetail() {
  const { tr, lang, reports } = useStore();
  const r = usePerUserReport(reports.projectsByUser);
  const rows = r.data?.rows || [];
  const chart = rows.slice(0, 10)
    .map((x) => ({ label: displayName(x, lang), value: num(x.tasks_done) }))
    .filter((x) => x.value > 0);

  return (
    <div>
      <DetailHead title={`📋 ${tr('kpiProjectsDetail')}`} sub={tr('kpiProjectsHint')}
        filter={<PeriodFilter {...r} />} />
      <StateBlock loading={r.loading && !r.data} err={r.err}>
        <div className="wgrid">
          <div className="panel glass w-4">
            <div className="panel-head"><h3>📊 {tr('kpiPerUserChart')}</h3></div>
            <div className="panel-sub">{tr('tasksDone')}</div>
            {chart.length === 0 ? <div className="empty">{tr('noData')}</div> : <BarsH data={chart} height={300} />}
          </div>
          <div className="panel glass w-8">
            <div className="panel-head">
              <h3>👥 {tr('kpiProjectsDetail')}</h3>
              <span style={{ flex: 1 }} />
              <button className="btn sm ghost" title={tr('exportCsv')} disabled={!rows.length}
                onClick={() => downloadCsv(csvFilename('sbahc-kpi-projects'), [
                  [tr('user'), tr('department'), tr('tasksAssigned'), tr('tasksDone'), tr('tasksOpen'), tr('tasksOverdue'), tr('projectsInvolved'), tr('projectsOwned'), tr('completionRate')],
                  ...rows.map((x) => [
                    displayName(x, lang), x.section_code ? sectionName(x.section_code, lang) : deptName(x.dept_code, lang),
                    num(x.tasks_assigned), num(x.tasks_done), num(x.tasks_open), num(x.tasks_overdue),
                    num(x.projects_involved), num(x.projects_owned), pct(num(x.tasks_done), num(x.tasks_assigned)),
                  ]),
                ])}>⬇</button>
            </div>
            {rows.length === 0 ? <div className="empty">{tr('noData')}</div> : (
              <table className="tbl">
                <thead>
                  <tr>
                    <th>{tr('user')}</th><th>{tr('department')}</th>
                    <th>{tr('tasksAssigned')}</th><th>{tr('tasksDone')}</th>
                    <th>{tr('tasksOpen')}</th><th>{tr('tasksOverdue')}</th>
                    <th>{tr('projectsInvolved')}</th><th>{tr('projectsOwned')}</th>
                    <th>{tr('completionRate')}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((x) => {
                    const done = pct(num(x.tasks_done), num(x.tasks_assigned));
                    return (
                      <tr key={x.user_id} style={{ cursor: 'default' }}>
                        <td style={{ fontWeight: 600 }}>{displayName(x, lang)}</td>
                        <td>{x.section_code ? sectionName(x.section_code, lang) : deptName(x.dept_code, lang)}</td>
                        <td>{num(x.tasks_assigned)}</td>
                        <td style={{ fontWeight: 700 }}>{num(x.tasks_done)}</td>
                        <td>{num(x.tasks_open)}</td>
                        <td>{num(x.tasks_overdue) > 0
                          ? <span className="badge h_red">{num(x.tasks_overdue)}</span> : '—'}</td>
                        <td>{num(x.projects_involved)}</td>
                        <td>{num(x.projects_owned)}</td>
                        <td>
                          <span className={`badge ${done >= 75 ? 'h_green' : done >= 40 ? 'h_amber' : 'st_closed'}`}>{done}%</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
        <div className="hint" style={{ marginTop: 12 }}>ℹ️ {tr('kpiTaskDateNote')}</div>
      </StateBlock>
    </div>
  );
}

export default function Kpis() {
  return (
    <Routes>
      <Route path="/" element={<Overview />} />
      <Route path="tickets" element={<TicketsDetail />} />
      <Route path="projects" element={<ProjectsDetail />} />
      <Route path="*" element={<Overview />} />
    </Routes>
  );
}
