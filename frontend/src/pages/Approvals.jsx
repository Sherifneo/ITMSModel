import React, { useState, useMemo } from 'react';
import { useStore } from '../store.jsx';
import { Avatar, PriorityBadge } from '../ui.jsx';
import { deptName, sectionName, findCat, findSub, userName } from '../data.js';
import { timeAgo } from '../i18n.js';

// --- Approval Detail Drawer ---
function ApprovalDetailDrawer({ approval, ticket, changeRequest, project, onClose, onApprove, onReject, busy }) {
  const { tr, lang } = useStore();
  
  let title = `Approval #${approval.id}`;
  let reqName = approval.requester_name;
  let desc = '';
  let priority = null;
  let dept = null;
  let serviceName = null;
  
  if (approval.kind === 'rota_edit') {
    const p = approval.payload || {};
    title = p.action === 'cancel' ? `Cancel Duty Request` : `Edit Duty Request`;
    desc = `${p.notes ? 'Notes: ' + p.notes : ''}`;
    serviceName = `Workforce & Rota`;
  } else if (changeRequest) {
    title = changeRequest.title;
    desc = changeRequest.description || '';
    dept = project ? project.dept : null;
    serviceName = project ? `Project: ${project.code}` : 'Change Request';
  } else if (ticket) {
    title = ticket.title[lang] || title;
    desc = ticket.desc[lang] || '';
    priority = ticket.priority;
    dept = ticket.dept;
    const cat = findCat(ticket.cat1);
    const sub = findSub(ticket.cat1, ticket.cat2);
    if (cat && sub) {
      serviceName = `${lang === 'ar' ? cat.ar : cat.en} — ${lang === 'ar' ? sub.ar : sub.en}`;
    }
  }

  const stepString = approval.totalSteps > 1 ? `Step ${approval.sequenceOrder} of ${approval.totalSteps}` : null;

  return (
    <div className="drawer-wrap" onClick={onClose}>
      <div className="drawer glass glass-strong" onClick={(e) => e.stopPropagation()} style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ margin: 0, fontSize: 20 }}>Request Details</h2>
          <button className="btn sm ghost" onClick={onClose}>✕</button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <div style={{ color: 'var(--ink-3)', fontSize: 12, fontWeight: 700, textTransform: 'uppercase', marginBottom: 4 }}>Request</div>
            <div style={{ fontSize: 18, fontWeight: 600, color: 'var(--ink-1)' }}>{title}</div>
          </div>
          
          <div className="grid2" style={{ gap: 16 }}>
            <div>
              <div style={{ color: 'var(--ink-3)', fontSize: 12, fontWeight: 700, textTransform: 'uppercase', marginBottom: 4 }}>Requester</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Avatar id={approval.requestedBy} sm />
                <span style={{ fontSize: 14, fontWeight: 500 }}>{reqName}</span>
              </div>
            </div>
            
            {dept && (
              <div>
                <div style={{ color: 'var(--ink-3)', fontSize: 12, fontWeight: 700, textTransform: 'uppercase', marginBottom: 4 }}>Department</div>
                <div style={{ fontSize: 14 }}>{deptName(dept, lang)}</div>
              </div>
            )}
            
            {serviceName && (
              <div>
                <div style={{ color: 'var(--ink-3)', fontSize: 12, fontWeight: 700, textTransform: 'uppercase', marginBottom: 4 }}>Service / Project</div>
                <div style={{ fontSize: 14 }}>{serviceName}</div>
              </div>
            )}
            
            {priority && (
              <div>
                <div style={{ color: 'var(--ink-3)', fontSize: 12, fontWeight: 700, textTransform: 'uppercase', marginBottom: 4 }}>Priority</div>
                <div><PriorityBadge p={priority} /></div>
              </div>
            )}
          </div>
          
          {desc && (
            <div>
              <div style={{ color: 'var(--ink-3)', fontSize: 12, fontWeight: 700, textTransform: 'uppercase', marginBottom: 4 }}>Description</div>
              <div style={{ fontSize: 14, lineHeight: 1.5, background: 'var(--surface-soft)', padding: 12, borderRadius: 8, border: '1px solid var(--glass-border)', whiteSpace: 'pre-wrap' }}>
                {desc}
              </div>
            </div>
          )}
          
          {approval.totalSteps > 1 && (
            <div style={{ marginTop: 8 }}>
              <div style={{ color: 'var(--ink-3)', fontSize: 12, fontWeight: 700, textTransform: 'uppercase', marginBottom: 8 }}>Approval Progress</div>
              <div style={{ background: 'var(--surface-hover)', padding: 16, borderRadius: 8, border: '1px solid var(--glass-border)' }}>
                {Array.from({ length: approval.totalSteps }).map((_, i) => {
                  const stepNum = i + 1;
                  const isPast = stepNum < approval.sequenceOrder;
                  const isCurrent = stepNum === approval.sequenceOrder;
                  return (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: i < approval.totalSteps - 1 ? 12 : 0, opacity: isPast ? 0.6 : 1 }}>
                      <div style={{ width: 24, height: 24, borderRadius: '50%', background: isPast ? 'var(--success)' : isCurrent ? 'var(--accent)' : 'transparent', border: `2px solid ${isPast ? 'var(--success)' : isCurrent ? 'var(--accent)' : 'var(--ink-4)'}`, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12 }}>
                        {isPast ? '✓' : isCurrent ? '●' : '○'}
                      </div>
                      <div style={{ fontWeight: isCurrent ? 600 : 400, color: isCurrent ? 'var(--accent-deep)' : 'var(--ink-1)', fontSize: 14 }}>
                        Step {stepNum} {isCurrent && '— Pending Your Approval'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div style={{ marginTop: 'auto', display: 'flex', gap: 12, borderTop: '1px solid var(--glass-border)', paddingTop: 20 }}>
          <button className="btn" style={{ flex: 1 }} onClick={onClose} disabled={busy}>Close</button>
          <button className="btn danger" style={{ flex: 1 }} disabled={busy} onClick={() => onReject()}>✕ {tr('reject')}</button>
          <button className="btn ok" style={{ flex: 2 }} disabled={busy} onClick={() => onApprove()}>✓ {tr('approve')}</button>
        </div>
      </div>
    </div>
  );
}

// --- Approval Row ---
export function ApprovalRow({ approval, ticket, changeRequest, project }) {
  const { tr, lang, decideApproval } = useStore();
  const [busy, setBusy] = useState(false);
  const [viewing, setViewing] = useState(false);

  const decide = async (approve) => {
    setBusy(true);
    try { await decideApproval(approval.id, approve); } 
    catch (e) { alert(e.message); }
    finally { setBusy(false); }
  };

  let title = `Approval #${approval.id}`;
  let reqName = approval.requester_name;
  let priority = null;
  let dept = null;
  let serviceName = null;
  
  if (approval.kind === 'rota_edit') {
    const p = approval.payload || {};
    title = p.action === 'cancel' ? `Cancel Duty Request` : `Edit Duty Request`;
    serviceName = `Workforce & Rota`;
  } else if (changeRequest) {
    title = changeRequest.title;
    dept = project ? project.dept : null;
    serviceName = project ? `Project: ${project.code}` : 'Change Request';
  } else if (ticket) {
    title = ticket.title[lang] || title;
    priority = ticket.priority;
    dept = ticket.dept;
    const cat = findCat(ticket.cat1);
    const sub = findSub(ticket.cat1, ticket.cat2);
    if (cat && sub) {
      serviceName = `${lang === 'ar' ? cat.ar : cat.en} — ${lang === 'ar' ? sub.ar : sub.en}`;
    }
  }

  const stepString = approval.totalSteps > 1 ? `Step ${approval.sequenceOrder} of ${approval.totalSteps}` : null;

  return (
    <>
      <div className="panel glass" style={{ padding: '16px 20px', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 300px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)', background: 'var(--surface-soft)', padding: '2px 6px', borderRadius: 4, border: '1px solid var(--accent-light)' }}>
              ● PENDING
            </span>
            {priority && <PriorityBadge p={priority} />}
            <span style={{ fontSize: 12, color: 'var(--ink-3)' }}>{timeAgo(approval.at || approval.createdAt, lang)}</span>
          </div>
          <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--ink-1)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {title}
          </div>
          <div style={{ fontSize: 13, color: 'var(--ink-2)', display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            <Avatar id={approval.requestedBy} sm style={{ width: 16, height: 16 }} />
            <span style={{ fontWeight: 500, color: 'var(--ink-1)' }}>{reqName}</span>
            {dept && <><span>·</span><span>{deptName(dept, lang)}</span></>}
          </div>
          <div style={{ fontSize: 12, color: 'var(--ink-3)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {serviceName}
          </div>
        </div>
        
        <div style={{ flex: '0 0 auto', minWidth: 120 }}>
          {stepString && (
            <div style={{ fontSize: 12, color: 'var(--ink-2)', background: 'var(--surface-soft)', padding: '4px 8px', borderRadius: 4, border: '1px solid var(--glass-border)', display: 'inline-block' }}>
              {stepString}
            </div>
          )}
        </div>
        
        <div style={{ flex: '0 0 auto', display: 'flex', gap: 8 }}>
          <button className="btn sm ghost" disabled={busy} onClick={() => setViewing(true)} style={{ height: 34, padding: '0 12px' }}>View</button>
          <button className="btn sm danger" disabled={busy} onClick={() => decide(false)} style={{ height: 34, padding: '0 12px' }}>Reject</button>
          <button className="btn sm ok" disabled={busy} onClick={() => decide(true)} style={{ height: 34, padding: '0 16px', fontWeight: 600 }}>Approve</button>
        </div>
      </div>
      
      {viewing && (
        <ApprovalDetailDrawer 
          approval={approval} ticket={ticket} changeRequest={changeRequest} project={project}
          busy={busy}
          onClose={() => setViewing(false)}
          onApprove={async () => { await decide(true); setViewing(false); }}
          onReject={async () => { await decide(false); setViewing(false); }}
        />
      )}
    </>
  );
}

// --- Main Approvals Page ---
export default function Approvals() {
  const { tr, approvals, tickets, projects } = useStore();
  const [filterText, setFilterText] = useState('');
  
  // Fake some metrics for visual demo (but use real approvals length for pending)
  const pendingCount = approvals.length;
  // A real app would calculate these, we'll rough estimate for visual spec:
  const todayCount = approvals.filter(a => new Date(a.createdAt || a.at).toDateString() === new Date().toDateString()).length;
  const highPriorityCount = approvals.filter(a => {
    const t = tickets.find(t => t.id === a.entity_id);
    return t && (t.priority === 'p1' || t.priority === 'p2');
  }).length;
  const overdueCount = 0;

  const filteredApprovals = useMemo(() => {
    if (!filterText) return approvals;
    const lower = filterText.toLowerCase();
    return approvals.filter(a => {
      let text = `approval ${a.id} ${a.requester_name}`;
      if (a.kind === 'change_request') {
        const project = projects.find((p) => p.changes.some((c) => c.id === a.entity_id));
        const changeRequest = project?.changes.find((c) => c.id === a.entity_id);
        if (changeRequest) text += ` ${changeRequest.title}`;
      } else if (a.kind === 'ticket') {
        const ticket = tickets.find((t) => t.id === a.entity_id);
        if (ticket) text += ` ${ticket.title.en} ${ticket.title.ar}`;
      }
      return text.toLowerCase().includes(lower);
    });
  }, [approvals, filterText, tickets, projects]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div>
        <h1 style={{ margin: '0 0 4px', fontSize: 24 }}>Approvals</h1>
        <p style={{ margin: 0, color: 'var(--ink-2)', fontSize: 14 }}>Review and action pending requests</p>
      </div>

      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <div className="panel glass" style={{ flex: 1, minWidth: 150, padding: 16 }}>
          <div style={{ fontSize: 12, color: 'var(--ink-2)', fontWeight: 600, textTransform: 'uppercase' }}>Pending</div>
          <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--ink-1)' }}>{pendingCount}</div>
        </div>
        <div className="panel glass" style={{ flex: 1, minWidth: 150, padding: 16 }}>
          <div style={{ fontSize: 12, color: 'var(--ink-2)', fontWeight: 600, textTransform: 'uppercase' }}>Today</div>
          <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--ink-1)' }}>{todayCount}</div>
        </div>
        <div className="panel glass" style={{ flex: 1, minWidth: 150, padding: 16 }}>
          <div style={{ fontSize: 12, color: 'var(--ink-2)', fontWeight: 600, textTransform: 'uppercase' }}>High Priority</div>
          <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--ink-1)' }}>{highPriorityCount}</div>
        </div>
        <div className="panel glass" style={{ flex: 1, minWidth: 150, padding: 16 }}>
          <div style={{ fontSize: 12, color: 'var(--ink-2)', fontWeight: 600, textTransform: 'uppercase' }}>Overdue</div>
          <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--ink-1)' }}>{overdueCount}</div>
        </div>
      </div>

      <div className="panel glass" style={{ display: 'flex', gap: 12, padding: '12px 16px', alignItems: 'center', flexWrap: 'wrap' }}>
        <input 
          className="input" 
          placeholder="Search approvals..." 
          value={filterText}
          onChange={e => setFilterText(e.target.value)}
          style={{ margin: 0, flex: '1 1 250px' }} 
        />
        <select className="input" style={{ margin: 0, flex: '0 0 auto' }}>
          <option>All Types</option>
          <option>Tickets</option>
          <option>Tasks</option>
          <option>Projects</option>
        </select>
        <select className="input" style={{ margin: 0, flex: '0 0 auto' }}>
          <option>All Priorities</option>
          <option>Critical / High</option>
          <option>Medium / Low</option>
        </select>
      </div>

      <div>
        {approvals.length === 0 ? (
          <div className="panel glass" style={{ padding: 40, textAlign: 'center' }}>
            <div style={{ fontSize: 24, marginBottom: 8 }}>✅</div>
            <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--ink-1)' }}>No pending approvals</div>
            <div style={{ fontSize: 14, color: 'var(--ink-2)' }}>You're all caught up.</div>
          </div>
        ) : filteredApprovals.length === 0 ? (
          <div className="panel glass" style={{ padding: 40, textAlign: 'center' }}>
            <div style={{ fontSize: 16, color: 'var(--ink-2)' }}>No approvals match your search.</div>
          </div>
        ) : (
          filteredApprovals.map((a) => {
            if (a.kind === 'change_request') {
              const project = projects.find((p) => p.changes.some((c) => c.id === a.entity_id));
              const changeRequest = project?.changes.find((c) => c.id === a.entity_id);
              return <ApprovalRow key={a.id} approval={a} changeRequest={changeRequest} project={project} />;
            }
            if (a.kind === 'rota_edit') {
              return <ApprovalRow key={a.id} approval={a} />;
            }
            return <ApprovalRow key={a.id} approval={a} ticket={tickets.find((t) => t.id === a.entity_id)} />;
          })
        )}
      </div>
    </div>
  );
}
