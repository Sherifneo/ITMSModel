import React from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../store.jsx';
import { PriorityBadge, StatusBadge } from '../ui.jsx';
import { ApprovalRow } from './Approvals.jsx';
import { ProjectCard } from './Projects.jsx';

function Section({ title, icon, more, empty, count, children }) {
  const { tr } = useStore();
  return (
    <div className="panel glass" style={{ marginBottom: 16 }}>
      <div className="panel-head">
        <h3>{icon} {title}{typeof count === 'number' ? ` (${count})` : ''}</h3>
        {more && <Link className="more" to={more}>{tr('viewAll')}</Link>}
      </div>
      {count === 0 ? <div className="empty">{empty}</div> : children}
    </div>
  );
}

// Consolidated daily working area: everything assigned to, requested by,
// owned by, or pending on the logged-in user, in one place — before this,
// Dashboard.jsx only had two narrow, separate widgets (My Tickets, My
// Tasks) with no My Approvals/My Projects equivalent.
export default function MyWork() {
  const { tr, lang, user, tickets, projects, approvals, teams, myRota } = useStore();

  const myTickets = tickets.filter((t) => !['resolved', 'closed'].includes(t.status)
    && (t.requester === user.id || t.assignee === user.id));

  const myTasks = projects.flatMap((p) => p.tasks
    .filter((tk) => tk.assignee === user.id && tk.col !== 'done')
    .map((tk) => ({ ...tk, project: p })));

  const myApprovals = approvals.filter((a) => a.approver === user.id);

  const myTeamIds = teams.filter((tm) => tm.members.some((m) => m.id === user.id)).map((tm) => tm.id);
  const myProjects = projects.filter((p) => p.owner === user.id || myTeamIds.includes(p.teamId));

  return (
    <div>
      <div className="hint" style={{ margin: '2px 2px 16px' }}>{tr('myWorkHint')}</div>

      <Section title={tr('myApprovals')} icon="✅" more="/approvals" empty={tr('noApprovals')} count={myApprovals.length}>
        {myApprovals.map((a) => {
          if (a.kind === 'change_request') {
            const proj = projects.find((p) => p.changes.some((c) => c.id === a.entity_id));
            const changeRequest = proj?.changes.find((c) => c.id === a.entity_id);
            return <ApprovalRow key={a.id} approval={a} changeRequest={changeRequest} project={proj} />;
          }
          if (a.kind === 'rota_edit') {
            return <ApprovalRow key={a.id} approval={a} />;
          }
          return <ApprovalRow key={a.id} approval={a} ticket={tickets.find((t) => t.id === a.entity_id)} />;
        })}
      </Section>

      <Section title={tr('myTickets')} icon="🎫" more="/tickets" empty={tr('noTickets')} count={myTickets.length}>
        {myTickets.map((t) => (
          <Link key={t.id} to="/tickets" className="row"
            style={{ padding: '9px 0', borderTop: '1px solid var(--hairline)', textDecoration: 'none', color: 'inherit', flexWrap: 'wrap' }}>
            <span className="tnum" style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent-deep)' }}>{t.number}</span>
            <span style={{ fontSize: 13, fontWeight: 600, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {t.title[lang]}
            </span>
            <PriorityBadge p={t.priority} />
            <StatusBadge s={t.status} />
          </Link>
        ))}
      </Section>

      <Section title={tr('myTasks')} icon="🗂️" more="/projects" empty={tr('noTasks')} count={myTasks.length}>
        {myTasks.map((tk) => (
          <div key={tk.id} className="row" style={{ padding: '8px 0', borderTop: '1px solid var(--hairline)', flexWrap: 'wrap' }}>
            <span style={{ fontSize: 13, fontWeight: 600, flex: 1 }}>{tk.title[lang]}</span>
            {tk.overdue && <span className="badge sla-breach">⏰ {tr('overdue')}</span>}
            <Link to={`/projects/${tk.project.id}`} className="ktag" style={{ textDecoration: 'none' }}>{tk.project.code}</Link>
          </div>
        ))}
      </Section>

      <Section title={tr('myProjects')} icon="📋" more="/projects" empty={tr('noData')} count={myProjects.length}>
        <div className="wgrid">
          {myProjects.map((p) => <div key={p.id} className="w-6"><ProjectCard p={p} /></div>)}
        </div>
      </Section>

      <Section title={tr('myRota')} icon="🗓️" more="/rota" empty={tr('noRotaAssignments')} count={myRota.length}>
        {myRota.map((a) => (
          <div key={a.id} className="row" style={{ padding: '8px 0', borderTop: '1px solid var(--hairline)', flexWrap: 'wrap' }}>
            <span className="ktag" style={{ background: a.color || undefined }}>
              {lang === 'ar' ? a.duty_type_name_ar : a.duty_type_name_en}
            </span>
            <span style={{ fontSize: 13, flex: 1 }}>{a.rota_date?.slice(0, 10)}</span>
            <span className="muted" style={{ fontSize: 12 }}>
              {new Date(a.start_datetime).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' })}
              {' – '}
              {new Date(a.end_datetime).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>
        ))}
      </Section>
    </div>
  );
}
