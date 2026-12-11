import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useStore, slaState } from '../store.jsx';
import { ProgressBar, StatusBadge, PriorityBadge, Avatar } from '../ui.jsx';
import { BarsH, DonutChart, StackedBars, TrendArea, useChartTheme } from '../charts.jsx';
import { SECTIONS, sectionName, projectHealth, deptName, userName } from '../data.js';
import { timeAgo } from '../i18n.js';

const STATUS_ORDER = ['new', 'triage', 'pending_approval', 'in_progress', 'waiting_user', 'on_hold'];

function Kpi({ label, value, sub, glyph, accent, to }) {
  const body = (
    <>
      {glyph && <div className="kpi-glyph">{glyph}</div>}
      <div className="kpi-k">{label}</div>
      <div className="kpi-v">{value}</div>
      {sub && <div className="kpi-sub">{sub}</div>}
    </>
  );
  const cls = `kpi glass${accent ? ` accent-${accent}` : ''}`;
  return to
    ? <Link to={to} className={cls} style={{ textDecoration: 'none', color: 'inherit' }}>{body}</Link>
    : <div className={cls}>{body}</div>;
}

function Panel({ title, sub, span = 6, more, children }) {
  const { tr } = useStore();
  return (
    <div className={`panel glass w-${span}`}>
      <div className="panel-head">
        <h3>{title}</h3>
        {more && <Link className="more" to={more}>{tr('viewAll')}</Link>}
      </div>
      {sub && <div className="panel-sub">{sub}</div>}
      {children}
    </div>
  );
}

export default function Dashboard() {
  const { tr, lang, user, tickets, projects, notifs, approvals } = useStore();
  const t = useChartTheme();

  // Every figure below is derived from the live store arrays — same source as
  // the previous dashboard, only the presentation changed.
  const open = useMemo(() => tickets.filter((x) => !['resolved', 'closed'].includes(x.status)), [tickets]);
  const atRisk = useMemo(() => open.filter((x) => slaState(x) !== 'ok'), [open]);
  const breached = useMemo(() => open.filter((x) => slaState(x) === 'breach'), [open]);

  const byStatus = useMemo(() => STATUS_ORDER
    .map((s) => ({ label: tr(`st_${s}`), value: open.filter((x) => x.status === s).length }))
    .filter((d) => d.value > 0), [open, lang]);

  const bySection = useMemo(() => SECTIONS
    .map((s) => ({ label: sectionName(s.code, lang), value: open.filter((x) => x.section === s.code).length }))
    .filter((d) => d.value > 0)
    .sort((a, b) => b.value - a.value), [open, lang]);

  const byPriority = useMemo(() => ['P1', 'P2', 'P3', 'P4']
    .map((p) => ({
      label: `${p} · ${tr({ P1: 'p_critical', P2: 'p_high', P3: 'p_medium', P4: 'p_low' }[p])}`,
      incidents: open.filter((x) => x.priority === p && x.requestType === 'incident').length,
      requests: open.filter((x) => x.priority === p && x.requestType === 'service_request').length,
    }))
    .filter((d) => d.incidents + d.requests > 0), [open, lang]);

  // Ticket inflow by day over the last 14 days, from real created dates.
  const inflow = useMemo(() => {
    const days = [];
    for (let i = 13; i >= 0; i -= 1) {
      const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i);
      const next = new Date(d); next.setDate(next.getDate() + 1);
      days.push({
        label: d.toLocaleDateString(lang === 'ar' ? 'ar-SA' : 'en-GB', { day: 'numeric', month: 'short' }),
        value: tickets.filter((x) => {
          const c = new Date(x.createdAt).getTime();
          return c >= d.getTime() && c < next.getTime();
        }).length,
      });
    }
    return days;
  }, [tickets, lang]);

  const active = useMemo(() => projects.filter((p) => p.status !== 'completed'), [projects]);
  const healthCounts = useMemo(() => {
    const acc = { green: 0, amber: 0, red: 0, grey: 0 };
    active.forEach((p) => { acc[projectHealth(p)] += 1; });
    const colors = { green: t.ok, amber: t.warn, red: t.danger, grey: t.ink3 };
    return Object.entries(acc).filter(([, v]) => v > 0)
      .map(([k, v]) => ({ label: tr(`h_${k}`), value: v, color: colors[k] }));
  }, [active, lang, t]);

  const myTickets = open.filter((x) => x.requester === user.id || x.assignee === user.id);
  const myTasks = projects.flatMap((p) =>
    p.tasks.filter((tk) => tk.assignee === user.id && tk.col !== 'done').map((tk) => ({ ...tk, project: p })));
  const overdueTasks = projects.reduce((sum, p) => sum + p.tasks.filter((tk) => tk.overdue).length, 0);
  const escalated = active.filter((p) => p.escalations?.some((e) => e.state === 'open'));

  return (
    <div>
      <div className="cards kpi-row">
        <Kpi label={tr('openTickets')} value={open.length} glyph="🎫" to="/tickets"
          sub={`${tickets.length} ${tr('total').toLowerCase()}`} />
        <Kpi label={tr('slaAtRisk')} value={atRisk.length} glyph="⏱️" to="/tickets"
          accent={breached.length > 0 ? 'danger' : atRisk.length > 0 ? 'warn' : 'ok'}
          sub={`${breached.length} ${tr('breached').toLowerCase()}`} />
        <Kpi label={tr('pendingApprovals')} value={approvals.length} glyph="✅" to="/approvals"
          accent={approvals.length > 0 ? 'warn' : undefined} />
        <Kpi label={tr('activeProjects')} value={active.length} glyph="📋" to="/projects"
          sub={`${active.filter((p) => p.delayed).length} ${tr('delayedCount').toLowerCase()}`} />
        <Kpi label={tr('escalatedCount')} value={escalated.length} glyph="🔺" to="/projects"
          accent={escalated.length > 0 ? 'danger' : undefined} />
        <Kpi label={tr('overdue')} value={overdueTasks} glyph="⏰" to="/projects"
          accent={overdueTasks > 0 ? 'warn' : undefined} sub={tr('overdueTasksNote')} />
      </div>

      <div className="wgrid">
        <Panel span={8} title={`📈 ${tr('ticketsCreated')}`} sub={tr('last30')}>
          <TrendArea data={inflow} name={tr('ticketsCreated')} />
        </Panel>
        <Panel span={4} title={`🎫 ${tr('ticketsByStatus')}`}>
          {byStatus.length === 0 ? <div className="empty">{tr('noTickets')}</div> : <DonutChart data={byStatus} />}
        </Panel>

        <Panel span={6} title={`🏢 ${tr('ticketsBySection')}`} more="/tickets">
          {bySection.length === 0 ? <div className="empty">{tr('noTickets')}</div> : <BarsH data={bySection} height={230} />}
        </Panel>
        <Panel span={6} title={`🎯 ${tr('priority')}`} sub={`${tr('incidents')} / ${tr('requests')}`}>
          {byPriority.length === 0 ? <div className="empty">{tr('noTickets')}</div> : (
            <StackedBars data={byPriority} height={230} series={[
              { key: 'incidents', name: tr('incidents') },
              { key: 'requests', name: tr('requests') },
            ]} />
          )}
        </Panel>

        <Panel span={4} title={`📋 ${tr('portfolioHealth')}`} more="/projects">
          {healthCounts.length === 0 ? <div className="empty">{tr('noData')}</div> : <DonutChart data={healthCounts} height={220} />}
        </Panel>
        <Panel span={8} title={`🏗️ ${tr('portfolio')}`} more="/projects">
          {active.length === 0 && <div className="empty">{tr('noData')}</div>}
          {[...active].sort((a, b) => (b.delayed - a.delayed) || (a.completion - b.completion)).slice(0, 6).map((p) => {
            const health = projectHealth(p);
            return (
              <div key={p.id} style={{ marginBottom: 13 }}>
                <div className="row" style={{ marginBottom: 5 }}>
                  <span style={{ fontSize: 12.5, fontWeight: 600, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {p.name[lang]}
                  </span>
                  <span className="muted" style={{ whiteSpace: 'nowrap' }}>{deptName(p.dept, lang)}</span>
                  <span className={`badge h_${health}`}>{tr(`h_${health}`)}</span>
                  <span className="muted" style={{ minWidth: 34, textAlign: 'end' }}>{p.completion}%</span>
                </div>
                <ProgressBar pct={p.completion} />
              </div>
            );
          })}
        </Panel>

        <Panel span={4} title={`✅ ${tr('pendingApprovals')}`} more="/approvals">
          {approvals.length === 0 && <div className="empty">{tr('noApprovals')}</div>}
          {approvals.slice(0, 6).map((a) => {
            const ticket = tickets.find((x) => x.id === a.entity_id);
            return (
              <Link key={a.id} to="/approvals" className="row"
                style={{ padding: '8px 0', borderTop: '1px solid var(--hairline)', textDecoration: 'none', color: 'inherit' }}>
                <Avatar id={a.requestedBy} sm />
                <span style={{ fontSize: 12.5, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {ticket ? `${ticket.number} · ${ticket.title[lang]}` : (a.requester_name || userName(a.requestedBy, lang))}
                </span>
                <span className="muted" style={{ whiteSpace: 'nowrap' }}>{timeAgo(a.at, lang)}</span>
              </Link>
            );
          })}
        </Panel>
        <Panel span={8} title={`👤 ${tr('myOpenTickets')}`} more="/tickets">
          {myTickets.length === 0 && <div className="empty">{tr('noTickets')}</div>}
          {myTickets.slice(0, 6).map((x) => (
            <div key={x.id} className="row" style={{ padding: '8px 0', borderTop: '1px solid var(--hairline)' }}>
              <span className="tnum" style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--accent-deep)' }}>{x.number}</span>
              <span style={{ fontSize: 13, fontWeight: 600, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {x.title[lang]}
              </span>
              <PriorityBadge p={x.priority} />
              <StatusBadge s={x.status} />
            </div>
          ))}
          {myTasks.length > 0 && (
            <>
              <div className="section-title" style={{ fontSize: 13.5, margin: '16px 0 6px' }}>{tr('myTasks')}</div>
              {myTasks.slice(0, 4).map((tk) => (
                <div key={tk.id} className="row" style={{ padding: '7px 0', borderTop: '1px solid var(--hairline)' }}>
                  <span style={{ fontSize: 12.5, fontWeight: 600, flex: 1 }}>{tk.title[lang]}</span>
                  {tk.overdue && <span className="badge sla-breach">⏰ {tr('overdue')}</span>}
                  <span className="ktag">{tk.project.code}</span>
                </div>
              ))}
            </>
          )}
        </Panel>
        <Panel span={12} title={`🔔 ${tr('recentActivity')}`}>
          {notifs.length === 0 && <div className="empty">{tr('noNotifications')}</div>}
          {notifs.slice(0, 7).map((n) => (
            <div key={n.id} className="row" style={{ padding: '8px 0', borderTop: '1px solid var(--hairline)' }}>
              <span style={{ fontSize: 12.5, flex: 1 }}>{n.text[lang]}</span>
              <span className="muted" style={{ whiteSpace: 'nowrap' }}>{timeAgo(n.at, lang)}</span>
            </div>
          ))}
          {escalated.length > 0 && (
            <>
              <div className="section-title" style={{ fontSize: 13.5, margin: '16px 0 6px' }}>🔺 {tr('escalationLog')}</div>
              {escalated.slice(0, 3).map((p) => (
                <div key={p.id} className="row" style={{ padding: '7px 0', borderTop: '1px solid var(--hairline)' }}>
                  <Avatar id={p.owner} sm />
                  <span style={{ fontSize: 12.5, fontWeight: 600, flex: 1 }}>{p.name[lang]}</span>
                  <span className="badge sla-breach">🔺</span>
                </div>
              ))}
            </>
          )}
        </Panel>
      </div>

      {/* SLA compliance is a server-side aggregate (resolved_at vs the stamped
          target), so it lives on the Reports page rather than being
          approximated from the list payload here. */}
      <div className="hint" style={{ marginTop: 12 }}>
        ⏱️ {tr('slaCompliance')} → <Link to="/reports">{tr('reports')}</Link>
      </div>
    </div>
  );
}
