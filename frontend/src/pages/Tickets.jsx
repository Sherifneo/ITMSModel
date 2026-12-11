import React, { useMemo, useState } from 'react';
import { useStore, slaState } from '../store.jsx';
import { Avatar, Modal, PriorityBadge, StatusBadge, SlaBadge, UserPicker } from '../ui.jsx';
import { CATEGORIES, SECTIONS, DEPARTMENTS, findCat, findSub, sectionName, deptName, userName } from '../data.js';
import { timeAgo, fmtDate } from '../i18n.js';
import { downloadCsv, csvFilename } from '../csv.js';

const REQUEST_TYPE_ICON = { incident: '🚨', access_request: '🔑', service_request: '🛎️' };

/* ------------------------------ new ticket ------------------------------ */
export function NewTicketModal({ onClose, linkedProjectId }) {
  const { tr, lang, user, createTicket, addAttachment, getApprovalPreview, getSubcategoryFields, assets, configurationItems, listKbArticles } = useStore();
  // Service request is the primary path: most traffic is a request, not a
  // fault. Picking Incident surfaces a nudge (below) but never blocks.
  const [requestType, setRequestType] = useState('service_request');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [cat1, setCat1] = useState(CATEGORIES[0].code);
  const [cat2, setCat2] = useState(CATEGORIES[0].sub[0].code);
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [priority, setPriority] = useState('P3');
  const [files, setFiles] = useState([]);
  // Set once the ticket itself is created, so a retry after a failed
  // attachment upload only re-attempts the attachments — never a second
  // ticket — and the form fields lock to avoid implying they're still live.
  const [createdTicket, setCreatedTicket] = useState(null);
  const cat = findCat(cat1);
  const sub = findSub(cat1, cat2);

  // Real approval preview, resolved server-side by the exact same
  // buildTicketApprovalChain() function POST /tickets uses — never a
  // client-side guess, so what's shown here always matches what gets
  // created. Workforce-driven: step 1 is the requester's real reporting
  // manager, not a role-based fallback.
  const [preview, setPreview] = useState(null);
  React.useEffect(() => {
    let live = true;
    getApprovalPreview(cat2).then((r) => { if (live) setPreview(r); }).catch(() => { if (live) setPreview(null); });
    return () => { live = false; };
  }, [cat2]);

  // Schema-driven per-service fields (backend/migrations/025) — most
  // subcategories define none, in which case fieldDefs is just empty and
  // the form stays plain title+description. Values are cleared whenever
  // the subcategory changes so a stale answer for one service's field
  // can't leak into another's payload.
  const [fieldDefs, setFieldDefs] = useState([]);
  const [customFieldValues, setCustomFieldValues] = useState({});
  React.useEffect(() => {
    let live = true;
    setCustomFieldValues({});
    getSubcategoryFields(cat2).then((r) => { if (live) setFieldDefs(r.fields); }).catch(() => { if (live) setFieldDefs([]); });
    return () => { live = false; };
  }, [cat2]);

  const [assetId, setAssetId] = useState('');
  const [ciId, setCiId] = useState('');

  // Knowledge Base suggestion during ticket creation — a simple
  // subcategory-code match, no search infrastructure, matching the
  // demo scope (backend/migrations/026).
  const [suggestedArticles, setSuggestedArticles] = useState([]);
  React.useEffect(() => {
    let live = true;
    listKbArticles({ subcategoryCode: cat2 }).then((r) => { if (live) setSuggestedArticles(r.articles); }).catch(() => { if (live) setSuggestedArticles([]); });
    return () => { live = false; };
  }, [cat2]);

  // Staff locked to Medium; managers may pick High; admin free.
  const canPick = user.role !== 'staff';
  const options = user.role === 'admin' ? ['P1', 'P2', 'P3', 'P4'] : ['P2', 'P3', 'P4'];

  return (
    <Modal title={tr('newTicket')} sub={`⚠️ ${tr('phiWarning')}`} onClose={onClose}>
      <label className="fld">{tr('requestType')}</label>
      {/* Service request listed first — it is the default and the common case. */}
      <div className="seg">
        {['service_request', 'incident', 'access_request'].map((rt) => (
          <button key={rt} className={requestType === rt ? 'on' : ''} disabled={!!createdTicket}
            onClick={() => setRequestType(rt)}>
            {rt === 'incident' ? '🚨' : rt === 'access_request' ? '🔑' : '🛎️'} {tr(rt)}
          </button>
        ))}
      </div>
      <div className="hint">
        {requestType === 'incident' ? tr('incidentHint')
          : requestType === 'access_request' ? tr('accessRequestHint') : tr('serviceRequestHint')}
      </div>
      {requestType === 'incident' && (
        <div className="callout warn">
          <span className="c-icon">⚠️</span>
          <div>
            {tr('incidentWarning')}
            <div style={{ marginTop: 8 }}>
              <button className="btn sm" onClick={() => setRequestType('service_request')}>
                🛎️ {tr('useServiceRequest')}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="grid2b" style={{ marginTop: 0 }}>
        <div>
          <label className="fld">{tr('category1')}</label>
          <select className="select" value={cat1} disabled={!!createdTicket}
            onChange={(e) => { setCat1(e.target.value); setCat2(findCat(e.target.value).sub[0].code); }}>
            {CATEGORIES.map((c) => (
              <option key={c.code} value={c.code}>{c.icon} {lang === 'ar' ? c.ar : c.en}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="fld">{tr('category2')}</label>
          <select className="select" value={cat2} disabled={!!createdTicket} onChange={(e) => setCat2(e.target.value)}>
            {cat.sub.map((s) => (
              <option key={s.code} value={s.code}>{lang === 'ar' ? s.ar : s.en}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="hint">→ {tr('section')}: <b>{sectionName(cat.section, lang)}</b></div>
      {preview?.needsApproval && (
        <>
          <div className="hint" style={{ color: 'var(--warn)' }}>⚑ {tr('requiresApprovalNote')}</div>
          {preview.chain.length <= 1 ? (
            <div className="hint" style={{ color: 'var(--warn)' }}>
              ✓ {tr('approverPreviewNote')} <b>{userName(preview.chain[0]?.approver_id, lang)}</b>
            </div>
          ) : (
            <div className="hint" style={{ color: 'var(--warn)' }}>
              ✓ {tr('approvalProgress')}: {preview.chain.length} {tr('stepsWord')}
            </div>
          )}
        </>
      )}

      <label className="fld">{tr('subject')}</label>
      <input className="input" value={title} disabled={!!createdTicket} onChange={(e) => setTitle(e.target.value)} />

      <label className="fld">{tr('description')}</label>
      <textarea className="input" rows={3} value={desc} disabled={!!createdTicket} onChange={(e) => setDesc(e.target.value)} />

      {fieldDefs.map((f) => (
        <div key={f.field_key}>
          <label className="fld">
            {lang === 'ar' ? f.label_ar : f.label_en}{f.required ? ' *' : ''}
          </label>
          {f.field_type === 'textarea' ? (
            <textarea className="input" rows={2} disabled={!!createdTicket}
              value={customFieldValues[f.field_key] || ''}
              onChange={(e) => setCustomFieldValues((v) => ({ ...v, [f.field_key]: e.target.value }))} />
          ) : f.field_type === 'select' ? (
            <select className="select" disabled={!!createdTicket}
              value={customFieldValues[f.field_key] || ''}
              onChange={(e) => setCustomFieldValues((v) => ({ ...v, [f.field_key]: e.target.value }))}>
              <option value="">—</option>
              {(f.options || '').split(',').map((opt) => <option key={opt} value={opt}>{opt}</option>)}
            </select>
          ) : (
            <input className="input" type={f.field_type === 'date' ? 'date' : 'text'} disabled={!!createdTicket}
              value={customFieldValues[f.field_key] || ''}
              onChange={(e) => setCustomFieldValues((v) => ({ ...v, [f.field_key]: e.target.value }))} />
          )}
        </div>
      ))}

      {suggestedArticles.length > 0 && (
        <div className="callout" style={{ marginTop: 10 }}>
          <span className="c-icon">📚</span>
          <div>
            <b>{tr('suggestedArticles')}</b>
            <ul style={{ margin: '6px 0 0', paddingInlineStart: 18 }}>
              {suggestedArticles.map((a) => (
                <li key={a.id}>{lang === 'ar' ? a.title_ar : a.title_en}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <div className="grid2b" style={{ marginTop: 10 }}>
        <div>
          <label className="fld">{tr('linkAsset')}</label>
          <select className="select" value={assetId} disabled={!!createdTicket} onChange={(e) => setAssetId(e.target.value)}>
            <option value="">{tr('noAssetSelected')}</option>
            {assets.map((a) => <option key={a.id} value={a.id}>{a.asset_tag}</option>)}
          </select>
        </div>
        <div>
          <label className="fld">{tr('linkCi')}</label>
          <select className="select" value={ciId} disabled={!!createdTicket} onChange={(e) => setCiId(e.target.value)}>
            <option value="">{tr('noAssetSelected')}</option>
            {configurationItems.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      </div>

      <label className="fld">{tr('priority')}</label>
      {canPick ? (
        <>
          <div className="seg">
            {options.map((p) => (
              <button key={p} className={priority === p ? 'on' : ''} disabled={!!createdTicket}
                onClick={() => setPriority(p)}>
                {tr({ P1: 'p_critical', P2: 'p_high', P3: 'p_medium', P4: 'p_low' }[p])}
              </button>
            ))}
          </div>
          {user.role === 'dept_head' && <div className="hint">{tr('managerPriorityNote')}</div>}
        </>
      ) : (
        <>
          <div className="row"><PriorityBadge p="P3" /></div>
          <div className="hint">🔒 {tr('priorityLockedNote')}</div>
        </>
      )}

      <label className="fld">📎 {tr('attachments')}</label>
      <input id="new-ticket-file-input" type="file" multiple style={{ display: 'none' }}
        onChange={(e) => { setFiles((fs) => [...fs, ...e.target.files]); e.target.value = ''; }} />
      <div className="row" style={{ flexWrap: 'wrap' }}>
        <label htmlFor="new-ticket-file-input" className="btn sm ghost" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}>
          📎 {tr('addAttachment')}
        </label>
        {files.map((f, i) => (
          <span key={i} className="ktag">{f.type?.startsWith('image/') ? '🖼️' : '📎'} {f.name}</span>
        ))}
      </div>
      <div className="hint">{tr('attachmentLimits')}</div>

      {createdTicket && (
        <div className="hint" style={{ marginTop: 8 }}>
          ✅ {tr('ticketCreatedRetryAttachments')} <b>{createdTicket.number}</b>
        </div>
      )}
      {err && <div className="hint" style={{ color: 'var(--danger)', marginTop: 8 }}>{err}</div>}
      <div className="modal-actions">
        <button className="btn" onClick={onClose} disabled={busy}>{createdTicket ? tr('close') : tr('cancel')}</button>
        <button className="btn primary"
          disabled={(!createdTicket && (!title.trim() || fieldDefs.some((f) => f.required && !customFieldValues[f.field_key]?.trim()))) || busy}
          onClick={async () => {
            setBusy(true); setErr('');
            let tk = createdTicket;
            if (!tk) {
              try {
                tk = await createTicket({
                  title: title.trim(), desc: desc.trim(), requestType, cat1, cat2, priority, linkedProjectId,
                  customFields: Object.keys(customFieldValues).length ? customFieldValues : undefined,
                  assetId: assetId || undefined, ciId: ciId || undefined,
                });
                setCreatedTicket(tk);
              } catch (ex) { setErr(ex.message); setBusy(false); return; }
            }

            // The ticket already exists at this point — a failed upload must
            // not look like the whole submission silently did nothing, so
            // keep the modal open with the real error instead of closing it,
            // and drop only the files that actually made it through so
            // Submit becomes a retry of just the failed ones.
            const failed = [];
            for (const f of files) {
              try { await addAttachment(tk.id, f); }
              catch (ex) { failed.push(f); setErr(`${tr('attachmentFailed')}: ${f.name} — ${ex.message}`); }
            }
            setBusy(false);
            if (failed.length) { setFiles(failed); return; }
            onClose();
          }}>
          {busy ? '…' : createdTicket ? tr('retry') : tr('submit')}
        </button>
      </div>
    </Modal>
  );
}

/* ------------------------------ detail drawer --------------------------- */
// Attachments are behind an authenticated endpoint, so a plain <a href> can't
// fetch them — the store pulls the file as a blob with the bearer token and
// hands it to the browser.
function AttachmentChips({ list, ticketId }) {
  const { tr, openAttachment } = useStore();
  const [busy, setBusy] = useState(null);
  const [err, setErr] = useState('');

  const open = async (a, inline) => {
    setBusy(a.id); setErr('');
    try { await openAttachment(ticketId, a.id, a.name, inline); }
    catch (e) { setErr(e.message); } finally { setBusy(null); }
  };

  return (
    <>
      <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
        {list.map((a) => {
          const viewable = a.type?.startsWith('image/') || a.type?.includes('pdf');
          return (
            <span key={a.id} className="att-chip" role="group">
              <span>{a.type?.includes('pdf') ? '📄' : a.type?.startsWith('image/') ? '🖼️' : '📎'}</span>
              <button type="button" className="att-chip" title={tr('download')}
                style={{ border: 'none', background: 'transparent', padding: 0 }}
                disabled={busy === a.id} onClick={() => open(a, false)}>
                {a.name}
              </button>
              <span className="att-size">{(a.size / 1024).toFixed(0)} KB</span>
              {viewable && (
                <button type="button" className="btn sm ghost" disabled={busy === a.id}
                  onClick={() => open(a, true)}>{tr('view')}</button>
              )}
            </span>
          );
        })}
      </div>
      {err && <div className="hint" style={{ color: 'var(--danger)' }}>{err}</div>}
    </>
  );
}

/* --------------------------- priority override -------------------------- */
const PRIORITY_ROLES = ['admin', 'ict_manager', 'section_manager', 'dept_head'];

function PriorityModal({ ticket, onClose, onDone }) {
  const { tr, setPriority } = useStore();
  const [p, setP] = useState(ticket.priority);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async () => {
    setBusy(true); setErr('');
    try { await setPriority(ticket.id, p, reason.trim()); onDone(); onClose(); }
    catch (e) { setErr(e.message); setBusy(false); }
  };

  return (
    <Modal title={tr('changePriority')} sub={ticket.number} onClose={onClose}>
      <label className="fld">{tr('newPriority')}</label>
      <div className="seg">
        {['P1', 'P2', 'P3', 'P4'].map((x) => (
          <button key={x} className={p === x ? 'on' : ''} onClick={() => setP(x)}>
            {tr({ P1: 'p_critical', P2: 'p_high', P3: 'p_medium', P4: 'p_low' }[x])}
          </button>
        ))}
      </div>

      <label className="fld">{tr('priorityReason')}</label>
      <textarea className="input" rows={3} autoFocus value={reason} onChange={(e) => setReason(e.target.value)} />
      <div className="hint">{tr('priorityReasonHint')}</div>

      {err && <div className="hint" style={{ color: 'var(--danger)', marginTop: 8 }}>{err}</div>}
      <div className="modal-actions">
        <button className="btn" onClick={onClose} disabled={busy}>{tr('cancel')}</button>
        <button className="btn primary" disabled={busy || reason.trim().length < 5 || p === ticket.priority}
          onClick={submit}>{busy ? '…' : tr('save')}</button>
      </div>
    </Modal>
  );
}

/* ------------------------- dependency handoff modal ---------------------- */
function DependencyModal({ ticket, onClose, onDone }) {
  const { tr, lang, linkDependency } = useStore();
  const ownDept = SECTIONS.find((s) => s.code === ticket.section)?.dept;
  // Default to a department other than the ticket's own — the whole point
  // of this action is handing part of the work to someone else — but keep
  // every department (including the ticket's own) selectable, since a
  // same-department handoff to a different section is still valid.
  const otherDepts = DEPARTMENTS.filter((d) => SECTIONS.some((s) => s.dept === d.code));
  const defaultDept = otherDepts.find((d) => d.code !== ownDept)?.code || otherDepts[0]?.code || '';
  const [deptCode, setDeptCode] = useState(defaultDept);
  const sections = SECTIONS.filter((s) => s.dept === deptCode && s.code !== ticket.section);
  const [targetSectionCode, setTargetSectionCode] = useState(sections[0]?.code || '');
  const [note, setNote] = useState('');
  const [assigneeId, setAssigneeId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const changeDept = (code) => {
    setDeptCode(code);
    const next = SECTIONS.filter((s) => s.dept === code && s.code !== ticket.section);
    setTargetSectionCode(next[0]?.code || '');
    setAssigneeId(null); // stale pick from the old section is no longer valid
  };
  const changeSection = (code) => { setTargetSectionCode(code); setAssigneeId(null); };

  const submit = async () => {
    setBusy(true); setErr('');
    try {
      await linkDependency(ticket.id, { targetSectionCode, note: note.trim(), assigneeId: assigneeId || undefined });
      onDone(); onClose();
    } catch (e) { setErr(e.message); setBusy(false); }
  };

  return (
    <Modal title={tr('linkDependency')} sub={ticket.number} onClose={onClose}>
      <div className="grid2b" style={{ marginTop: 0 }}>
        <div>
          <label className="fld">{tr('department')}</label>
          <select className="select" value={deptCode} onChange={(e) => changeDept(e.target.value)}>
            {otherDepts.map((d) => (
              <option key={d.code} value={d.code}>{lang === 'ar' ? d.ar : d.en}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="fld">{tr('section')}</label>
          <select className="select" value={targetSectionCode} onChange={(e) => changeSection(e.target.value)}>
            {sections.map((s) => (
              <option key={s.code} value={s.code}>{sectionName(s.code, lang)}</option>
            ))}
          </select>
        </div>
      </div>

      <label className="fld">{tr('dependencyNote')}</label>
      <textarea className="input" rows={3} autoFocus value={note} onChange={(e) => setNote(e.target.value)} />
      <div className="hint">{tr('dependencyNoteHint')}</div>

      <label className="fld">{tr('assignTo')}</label>
      <UserPicker value={assigneeId} onChange={setAssigneeId}
        filter={(u) => u.section_code === targetSectionCode} allowEmpty />
      <div className="hint">{tr('dependencyAssigneeHint')}</div>

      {err && <div className="hint" style={{ color: 'var(--danger)', marginTop: 8 }}>{err}</div>}
      <div className="modal-actions">
        <button className="btn" onClick={onClose} disabled={busy}>{tr('cancel')}</button>
        <button className="btn primary" disabled={busy || !note.trim() || !targetSectionCode}
          onClick={submit}>{busy ? '…' : tr('save')}</button>
      </div>
    </Modal>
  );
}

/* --------------------------- cross-dept claim modal ----------------------- */
function ClaimModal({ ticket, onClose, onDone }) {
  const { tr, requestClaim } = useStore();
  const [scope, setScope] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async () => {
    setBusy(true); setErr('');
    try { await requestClaim(ticket.id, scope.trim()); onDone(); onClose(); }
    catch (e) { setErr(e.message); setBusy(false); }
  };

  return (
    <Modal title={tr('claimTicket')} sub={ticket.number} onClose={onClose}>
      <label className="fld">{tr('claimScope')}</label>
      <textarea className="input" rows={3} autoFocus value={scope} onChange={(e) => setScope(e.target.value)} />
      <div className="hint">{tr('claimScopeHint')}</div>

      {err && <div className="hint" style={{ color: 'var(--danger)', marginTop: 8 }}>{err}</div>}
      <div className="modal-actions">
        <button className="btn" onClick={onClose} disabled={busy}>{tr('cancel')}</button>
        <button className="btn primary" disabled={busy || scope.trim().length < 5}
          onClick={submit}>{busy ? '…' : tr('submit')}</button>
      </div>
    </Modal>
  );
}

function Drawer({ ticket, onClose }) {
  const {
    tr, lang, user, projects, tickets,
    setStatus, assign, addComment, promoteToTask, canTake, requestReassign, decideReassign, addAttachment,
    getTicketDetail, canLinkDependency, canClaim, decideClaim,
    assignDependency, commentOnDependency, resolveDependency,
  } = useStore();
  const listRow = tickets.find((x) => x.id === ticket.id) || ticket;
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [comment, setComment] = useState('');
  const [promoting, setPromoting] = useState(false);
  const [promoteErr, setPromoteErr] = useState('');
  const [changingPriority, setChangingPriority] = useState(false);
  const [linkingDependency, setLinkingDependency] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadErr, setUploadErr] = useState('');
  const [depAssigning, setDepAssigning] = useState(null);
  const [depAssignPick, setDepAssignPick] = useState(null);
  const [depCommentDrafts, setDepCommentDrafts] = useState({});

  const load = React.useCallback(() => {
    setLoading(true);
    getTicketDetail(ticket.id).then(setDetail).finally(() => setLoading(false));
  }, [ticket.id, getTicketDetail]);
  React.useEffect(() => { load(); }, [load]);

  const t = { ...listRow, ...(detail || {}) }; // status/priority/etc from the live list row, detail fields layered on
  const isWorker = ['admin', 'agent'].includes(user.role);
  const sameSection = canTake(t);
  const closed = t.status === 'closed';
  const st = slaState(t);
  const sub = findSub(t.cat1, t.cat2);

  if (loading && !detail) {
    return (
      <div className="drawer-wrap" onClick={onClose}>
        <div className="drawer glass glass-strong" onClick={(e) => e.stopPropagation()}>
          <div className="row"><span style={{ flex: 1 }} /><button className="iconbtn" onClick={onClose}>✕</button></div>
          <div className="empty">…</div>
        </div>
      </div>
    );
  }

  return (
    <div className="drawer-wrap" onClick={onClose}>
      <div className="drawer glass glass-strong" onClick={(e) => e.stopPropagation()}>
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <span className="tnum" style={{ fontWeight: 800, color: 'var(--accent-deep)' }}>{t.number}</span>
          <span className="ktag">{REQUEST_TYPE_ICON[t.requestType] || '🛎️'} {tr(t.requestType)}</span>
          <PriorityBadge p={t.priority} />
          <StatusBadge s={t.status} />
          <SlaBadge state={st} />
          <span style={{ flex: 1 }} />
          <button className="iconbtn" onClick={onClose}>✕</button>
        </div>
        <h2 style={{ fontSize: 19, margin: '12px 0 6px' }}>{t.title[lang]}</h2>
        <p style={{ fontSize: 13.5, color: 'var(--ink-2)', lineHeight: 1.55 }}>{t.desc[lang]}</p>

        {(t.assetTag || t.ciName) && (
          <div className="row" style={{ flexWrap: 'wrap', marginTop: 10 }}>
            {t.assetTag && <span className="ktag">💻 {t.assetTag}</span>}
            {t.ciName && <span className="ktag">🧩 {t.ciName}</span>}
          </div>
        )}

        {t.customFields && Object.keys(t.customFields).length > 0 && (
          <div className="panel glass" style={{ padding: 14, marginTop: 10 }}>
            {Object.entries(t.customFields).map(([k, v]) => (
              <div key={k} style={{ marginBottom: 6 }}>
                <span className="muted" style={{ fontSize: 11.5 }}>{k.replace(/_/g, ' ')}</span>
                <div style={{ fontSize: 13 }}>{v}</div>
              </div>
            ))}
          </div>
        )}

        <div className="grid2b" style={{ marginTop: 16 }}>
          <div className="panel glass" style={{ padding: 14 }}>
            <div className="muted">{tr('requester')}</div>
            <div className="row" style={{ marginTop: 6 }}><Avatar id={t.requester} sm /><b style={{ fontSize: 13 }}>{userName(t.requester, lang)}</b></div>
            <div className="muted" style={{ marginTop: 10 }}>{tr('department')}</div>
            <b style={{ fontSize: 13 }}>{deptName(t.dept, lang)}</b>
            <div className="muted" style={{ marginTop: 10 }}>{tr('category1')} / {tr('category2')}</div>
            <b style={{ fontSize: 13 }}>{findCat(t.cat1)?.[lang === 'ar' ? 'ar' : 'en']} — {sub?.[lang === 'ar' ? 'ar' : 'en']}</b>
            <div className="muted" style={{ marginTop: 10 }}>{tr('section')}</div>
            <b style={{ fontSize: 13 }}>{sectionName(t.section, lang)}</b>
          </div>
          <div className="panel glass" style={{ padding: 14 }}>
            <div className="muted">{tr('assignee')}</div>
            <div className="row" style={{ marginTop: 6 }}>
              {t.assignee ? (<><Avatar id={t.assignee} sm /><b style={{ fontSize: 13 }}>{userName(t.assignee, lang)}</b></>)
                : <span className="muted">{tr('unassigned')}</span>}
            </div>
            <div className="muted" style={{ marginTop: 10 }}>{tr('responseDue')}</div>
            <b style={{ fontSize: 13 }}>{timeAgo(t.respDue, lang)}</b>
            <div className="muted" style={{ marginTop: 10 }}>{tr('resolutionDue')}</div>
            <b style={{ fontSize: 13, color: st === 'breach' ? 'var(--danger)' : 'inherit' }}>{timeAgo(t.resDue, lang)}</b>
          </div>
        </div>

        {t.approval && (
          <div className="panel glass" style={{ padding: 14, marginTop: 12 }}>
            <span style={{ fontSize: 13 }}>
              {t.approval.state === 'pending' && <>⏳ {tr('awaitingApprovalOf')} <b>{userName(t.approval.approver, lang)}</b></>}
              {t.approval.state === 'approved' && <>✅ {tr('approvedBy')} <b>{userName(t.approval.by || t.approval.approver, lang)}</b></>}
              {t.approval.state === 'rejected' && <>❌ {tr('rejectedBy')} <b>{userName(t.approval.by || t.approval.approver, lang)}</b></>}
            </span>
            {t.approvalChain?.length > 1 && (
              <div className="row" style={{ gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
                {t.approvalChain.map((a, i) => (
                  <span key={a.id} className={`ktag ${a.state === 'approved' ? 'ok' : a.state === 'rejected' ? 'danger' : ''}`}>
                    {i + 1}/{t.approvalChain.length} {a.state === 'approved' ? '✓' : a.state === 'rejected' ? '✕' : '…'}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Parent/child dependency links */}
        {t.parentTicketId && (
          <div className="hint" style={{ marginTop: 10 }}>
            🔗 {tr('dependencyOf')} <b>{tickets.find((x) => x.id === t.parentTicketId)?.number || `#${t.parentTicketId}`}</b>
          </div>
        )}
        {(t.children || []).length > 0 && (
          <div className="panel glass" style={{ padding: 14, marginTop: 12 }}>
            <div className="muted">{tr('childTickets')}</div>
            <div className="row" style={{ flexWrap: 'wrap', marginTop: 6, gap: 6 }}>
              {t.children.map((c) => (
                <span key={c.id} className="ktag">🔗 {c.number} <StatusBadge s={c.status} /></span>
              ))}
            </div>
          </div>
        )}

        {/* Dependency Log — assign/comment/resolve, same pattern as project
            escalations, all logged on this ticket's own timeline rather than
            spinning up a separate ticket. */}
        {(t.dependencies || []).length > 0 && (
          <div className="panel glass" style={{ padding: 14, marginTop: 12 }}>
            <h3 style={{ margin: '0 0 4px' }}>🔗 {tr('dependencyLog')}</h3>
            {t.dependencies.map((d) => {
              const canManage = isWorker && sameSection;
              const canResolve = user.role === 'admin' || user.id === t.assignee || user.id === d.assignedTo;
              const draft = depCommentDrafts[d.id] || '';
              const setDraft = (v) => setDepCommentDrafts((s) => ({ ...s, [d.id]: v }));
              return (
                <div key={d.id} style={{ padding: '10px 0', borderTop: '1px solid var(--hairline)' }}>
                  <div className="row" style={{ flexWrap: 'wrap' }}>
                    <Avatar id={d.by} sm /><b style={{ fontSize: 12.5 }}>{userName(d.by, lang)}</b>
                    <span className="ktag">{sectionName(d.sectionCode, lang)}</span>
                    {d.state === 'open'
                      ? <span className="badge sla-breach">{tr('escalated')}</span>
                      : <span className="badge sla-ok">✓ {tr('resolved')}</span>}
                    <span style={{ flex: 1 }} />
                    <span className="muted">{timeAgo(d.at, lang)}</span>
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--ink-2)', marginTop: 5 }}>{d.note[lang]}</div>

                  <div className="row" style={{ marginTop: 8, flexWrap: 'wrap' }}>
                    {d.assignedTo ? (
                      <span className="ktag">👤 {tr('assignedTo')}: {userName(d.assignedTo, lang)}</span>
                    ) : (
                      <span className="ktag">{tr('unassigned')}</span>
                    )}
                    {canManage && d.state === 'open' && (
                      <button className="btn sm ghost"
                        onClick={() => { setDepAssigning(d.id); setDepAssignPick(d.assignedTo || user.id); }}>
                        {tr('assign')}
                      </button>
                    )}
                    {canResolve && d.state === 'open' && (
                      <button className="btn sm ok" onClick={() => resolveDependency(d.id).then(load)}>✓ {tr('resolveEscalationAction')}</button>
                    )}
                  </div>
                  {d.state === 'closed' && d.resolvedBy && (
                    <div className="muted" style={{ marginTop: 4, fontSize: 11.5 }}>
                      {tr('resolvedBy')} {userName(d.resolvedBy, lang)} · {timeAgo(d.resolvedAt, lang)}
                    </div>
                  )}

                  {depAssigning === d.id && (
                    <div className="row" style={{ marginTop: 8 }}>
                      <UserPicker value={depAssignPick} onChange={setDepAssignPick}
                        filter={(u) => u.section_code === d.sectionCode} allowEmpty={false} />
                      <button className="btn primary sm"
                        onClick={() => { assignDependency(d.id, depAssignPick).then(load); setDepAssigning(null); }}>
                        {tr('save')}
                      </button>
                      <button className="btn sm ghost" onClick={() => setDepAssigning(null)}>{tr('cancel')}</button>
                    </div>
                  )}

                  <div style={{ marginTop: 10 }}>
                    {d.comments.map((c, i) => (
                      <div key={i} className="comment">
                        <Avatar id={c.by} sm />
                        <div className="bubble">
                          <div className="meta"><b>{userName(c.by, lang)}</b> · {timeAgo(c.at, lang)}</div>
                          {c.text[lang]}
                        </div>
                      </div>
                    ))}
                    {d.state === 'open' && (
                      <div className="row" style={{ marginTop: 6 }}>
                        <input className="input" placeholder={tr('writeComment')} value={draft}
                          onChange={(ev) => setDraft(ev.target.value)}
                          onKeyDown={(ev) => { if (ev.key === 'Enter' && draft.trim()) { commentOnDependency(d.id, draft.trim()).then(load); setDraft(''); } }} />
                        <button className="btn primary sm" disabled={!draft.trim()}
                          onClick={() => { commentOnDependency(d.id, draft.trim()).then(load); setDraft(''); }}>{tr('post')}</button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Cross-department claim flow */}
        {t.claim?.state === 'pending' && (
          <div className="panel glass" style={{ padding: 14, marginTop: 12 }}>
            <div className="row" style={{ flexWrap: 'wrap' }}>
              <span style={{ fontSize: 13 }}>
                🏳️ {tr('claimPending')} <b>{userName(t.claim.requestedBy, lang)}</b> → <b>{sectionName(t.claim.targetSection, lang)}</b>
              </span>
              <span style={{ flex: 1 }} />
              {(user.id === t.claim.approver || user.role === 'admin') && !closed && (
                <>
                  <button className="btn sm" onClick={() => decideClaim(t.claim.approvalId, false, tr('claimDecline')).then(load)}>{tr('claimDecline')}</button>
                  <button className="btn sm ok" onClick={() => decideClaim(t.claim.approvalId, true).then(load)}>✓ {tr('claimApprove')}</button>
                </>
              )}
            </div>
            {t.claim.scope && <div className="hint" style={{ marginTop: 6 }}>{t.claim.scope}</div>}
          </div>
        )}

        {/* Reassignment flow */}
        {t.reassign?.state === 'pending' && (
          <div className="panel glass" style={{ padding: 14, marginTop: 12 }}>
            <div className="row" style={{ flexWrap: 'wrap' }}>
              <span style={{ fontSize: 13 }}>
                🔁 {tr('reassignPending')} <b>{userName(t.reassign.requestedBy, lang)}</b>
              </span>
              <span style={{ flex: 1 }} />
              {(user.id === t.assignee || user.role === 'admin') && !closed && (
                <>
                  <button className="btn sm" onClick={() => decideReassign(t.reassign.approvalId, false).then(load)}>{tr('reassignDecline')}</button>
                  <button className="btn sm ok" onClick={() => decideReassign(t.reassign.approvalId, true).then(load)}>✓ {tr('reassignApprove')}</button>
                </>
              )}
            </div>
          </div>
        )}

        {isWorker && !closed && (
          <div className="row" style={{ marginTop: 16, flexWrap: 'wrap' }}>
            {!t.assignee && t.status !== 'pending_approval' && sameSection && (
              <button className="btn sm" onClick={() => assign(t.id).then(load)}>{tr('assignToMe')}</button>)}
            {t.assignee && t.assignee !== user.id && !t.reassign && sameSection && t.status !== 'pending_approval' && (
              <button className="btn sm ghost" onClick={() => requestReassign(t.id).then(load)}>🔁 {tr('requestReassign')}</button>)}
            {['new', 'triage', 'on_hold', 'waiting_user'].includes(t.status) && sameSection && (
              <button className="btn sm primary" onClick={() => setStatus(t.id, 'in_progress').then(load)}>{tr('startWork')}</button>)}
            {t.status === 'in_progress' && sameSection && (
              <>
                <button className="btn sm" onClick={() => setStatus(t.id, 'waiting_user').then(load)}>💬 {tr('waitingUserAction')}</button>
                <button className="btn sm" onClick={() => setStatus(t.id, 'on_hold').then(load)}>{tr('putOnHold')}</button>
                <button className="btn sm ok" onClick={() => setStatus(t.id, 'resolved').then(load)}>{tr('resolve')}</button>
              </>)}
            {t.status === 'resolved' && (
              <>
                <button className="btn sm" onClick={() => setStatus(t.id, 'new').then(load)}>{tr('reopen')}</button>
                <button className="btn sm ok" onClick={() => setStatus(t.id, 'closed').then(load)}>{tr('closeTicket')}</button>
              </>)}
            {!t.linkedProject && !['resolved', 'closed', 'pending_approval'].includes(t.status) && (
              <button className="btn sm ghost" onClick={() => setPromoting(true)}>⤴ {tr('promoteToTask')}</button>)}
            {t.linkedProject && (
              <span className="ktag">🔗 {tr('linkedToProject')} {projects.find((p) => p.id === t.linkedProject)?.code}</span>)}
            {canLinkDependency(t) && !['resolved', 'closed'].includes(t.status) && (
              <button className="btn sm ghost" onClick={() => setLinkingDependency(true)}>🔗 {tr('linkDependency')}</button>)}
          </div>
        )}
        {canClaim(t) && !t.claim && !['resolved', 'closed'].includes(t.status) && (
          <div className="row" style={{ marginTop: 12, flexWrap: 'wrap' }}>
            <button className="btn sm ghost" onClick={() => setClaiming(true)}>🏳️ {tr('claimTicket')}</button>
          </div>
        )}
        {/* Priority override sits outside the isWorker block: triage authority
            (ICT/dept management) is not necessarily the ticket's section. */}
        {PRIORITY_ROLES.includes(user.role) && !['resolved', 'closed'].includes(t.status) && (
          <div className="row" style={{ marginTop: 12, flexWrap: 'wrap' }}>
            <button className="btn sm ghost" onClick={() => setChangingPriority(true)}>
              🎯 {tr('changePriority')}
            </button>
          </div>
        )}
        {isWorker && !sameSection && !closed && (
          <div className="hint" style={{ marginTop: 10 }}>🔒 {tr('sectionLockNote')}</div>
        )}

        {changingPriority && (
          <PriorityModal ticket={t} onClose={() => setChangingPriority(false)} onDone={load} />
        )}

        {linkingDependency && (
          <DependencyModal ticket={t} onClose={() => setLinkingDependency(false)} onDone={load} />
        )}

        {claiming && (
          <ClaimModal ticket={t} onClose={() => setClaiming(false)} onDone={load} />
        )}

        {promoting && (
          <Modal title={tr('promoteToTask')} onClose={() => setPromoting(false)}>
            {promoteErr && <div className="hint" style={{ color: 'var(--danger)', marginBottom: 10 }}>{promoteErr}</div>}
            {projects.map((p) => (
              <div key={p.id} className="persona" style={{ textAlign: 'start', marginBottom: 10 }}
                onClick={async () => {
                  setPromoteErr('');
                  try { await promoteToTask(t.id, p.id); setPromoting(false); load(); }
                  catch (ex) { setPromoteErr(ex.message); }
                }}>
                <b>{p.name[lang]}</b>
                <span>{p.code} · {deptName(p.dept, lang)}</span>
              </div>
            ))}
          </Modal>
        )}

        <div className="section-title">📎 {tr('attachments')}</div>
        {(t.attachments || []).length > 0
          ? <AttachmentChips list={t.attachments} ticketId={t.id} />
          : <div className="muted">{tr('noAttachments')}</div>}
        {!closed && (
          <>
            <input id={`ticket-detail-file-input-${t.id}`} type="file" multiple style={{ display: 'none' }}
              onChange={async (e) => {
                const picked = [...e.target.files];
                e.target.value = '';
                setUploading(true); setUploadErr('');
                for (const f of picked) {
                  try { await addAttachment(t.id, f); }
                  catch (ex) { setUploadErr(`${tr('attachmentFailed')}: ${f.name} — ${ex.message}`); }
                }
                setUploading(false);
                load(); // re-read the ticket so the new rows appear
              }} />
            <label htmlFor={`ticket-detail-file-input-${t.id}`} className="btn sm ghost"
              style={{
                marginTop: 8, cursor: uploading ? 'default' : 'pointer', pointerEvents: uploading ? 'none' : 'auto',
                display: 'inline-flex', alignItems: 'center', opacity: uploading ? 0.6 : 1,
              }}>
              📎 {uploading ? tr('uploading') : tr('addAttachment')}
            </label>
            <div className="hint">{tr('attachmentLimits')}</div>
            {uploadErr && <div className="hint" style={{ color: 'var(--danger)' }}>{uploadErr}</div>}
          </>
        )}

        <div className="section-title">{tr('timeline')}</div>
        <div className="tl">
          {[...t.history].reverse().map((hEvt, i) => (
            <div key={i} className="tl-item">
              <div className="row" style={{ gap: 8 }}>
                <span style={{ flex: 1 }}>{hEvt.text[lang]}</span>
                <span className="muted" style={{ fontSize: 11.5, whiteSpace: 'nowrap' }}>
                  {hEvt.by ? userName(hEvt.by, lang) : tr('system')}
                </span>
              </div>
              <div className="when">{timeAgo(hEvt.at, lang)}</div>
            </div>
          ))}
        </div>

        <div className="section-title">{tr('comments')}</div>
        {t.comments.map((c, i) => (
          <div key={i} className="comment">
            <Avatar id={c.by} sm />
            <div className="bubble">
              <div className="meta"><b>{userName(c.by, lang)}</b> · {timeAgo(c.at, lang)}</div>
              {c.text[lang]}
            </div>
          </div>
        ))}
        {closed ? (
          <div className="hint">🔒 {tr('closedLocked')}</div>
        ) : (
          <div className="row">
            <input className="input" placeholder={tr('addComment')} value={comment}
              onChange={(e) => setComment(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && comment.trim()) { addComment(t.id, comment.trim()).then(load); setComment(''); } }} />
            <button className="btn primary sm" disabled={!comment.trim()}
              onClick={() => { addComment(t.id, comment.trim()).then(load); setComment(''); }}>{tr('post')}</button>
          </div>
        )}
      </div>
    </div>
  );
}

/* --------------------------------- list --------------------------------- */
export default function Tickets() {
  const { tr, lang, user, tickets } = useStore();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [status, setStatus] = useState('');
  const [prio, setPrio] = useState('');
  const [openNew, setOpenNew] = useState(false);
  const [sel, setSel] = useState(null);

  const visible = useMemo(() => {
    let list = tickets;
    // Visibility scoping (staff → own, dept_head → own dept, agent → own
    // section) is enforced server-side per §88; the list already arrives
    // pre-scoped, so only client-side display filters apply here.
    if (cat) list = list.filter((t) => t.cat1 === cat);
    if (status) list = list.filter((t) => t.status === status);
    if (prio) list = list.filter((t) => t.priority === prio);
    if (q) {
      const needle = q.toLowerCase();
      list = list.filter((t) =>
        t.number.toLowerCase().includes(needle) ||
        t.title.en.toLowerCase().includes(needle) || t.title.ar.includes(q));
    }
    return list;
  }, [tickets, user, q, cat, status, prio]);

  const statuses = ['new', 'triage', 'pending_approval', 'in_progress', 'waiting_user', 'on_hold', 'resolved', 'closed'];

  return (
    <div>
      <div className="filters">
        <input className="input grow" placeholder={tr('search')} value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="select" value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="">{tr('allCategories')}</option>
          {CATEGORIES.map((c) => <option key={c.code} value={c.code}>{lang === 'ar' ? c.ar : c.en}</option>)}
        </select>
        <select className="select" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">{tr('allStatuses')}</option>
          {statuses.map((s) => <option key={s} value={s}>{tr(`st_${s}`)}</option>)}
        </select>
        <select className="select" value={prio} onChange={(e) => setPrio(e.target.value)}>
          <option value="">{tr('allPriorities')}</option>
          {['P1', 'P2', 'P3', 'P4'].map((p) => <option key={p}>{p}</option>)}
        </select>
        <button className="btn" disabled={!visible.length} title={tr('exportCsv')}
          onClick={() => downloadCsv(csvFilename('sbahc-tickets'), [
            [tr('number'), tr('subject'), tr('status'), tr('priority'), tr('category'),
              tr('section'), tr('requester'), tr('assignee'), tr('created'),
              tr('responseDue'), tr('resolutionDue')],
            ...visible.map((tk) => {
              const c = findCat(tk.cat1);
              return [
                tk.number, tk.title[lang], tr(`st_${tk.status}`), tk.priority,
                c ? (lang === 'ar' ? c.ar : c.en) : (tk.cat1 || ''),
                sectionName(tk.section, lang),
                userName(tk.requester, lang),
                tk.assignee ? userName(tk.assignee, lang) : '',
                fmtDate(tk.createdAt, lang),
                tk.respDue ? fmtDate(tk.respDue, lang) : '',
                tk.resDue ? fmtDate(tk.resDue, lang) : '',
              ];
            }),
          ])}>⬇ {tr('export')}</button>
        <button className="btn primary" onClick={() => setOpenNew(true)}>＋ {tr('newTicket')}</button>
      </div>

      <div className="panel glass" style={{ padding: '8px 6px' }}>
        <table className="tbl">
          <thead>
            <tr>
              <th>#</th><th>{tr('subject')}</th><th>{tr('section')}</th><th>{tr('priority')}</th>
              <th>{tr('status')}</th><th>{tr('slaDue')}</th><th>{tr('assignee')}</th><th>{tr('created')}</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((t) => (
              <tr key={t.id} onClick={() => setSel(t)}>
                <td className="tnum">{t.number}</td>
                <td className="ttitle">{REQUEST_TYPE_ICON[t.requestType] || '🛎️'} {t.title[lang]}</td>
                <td style={{ fontSize: 12 }}>{sectionName(t.section, lang)}</td>
                <td><PriorityBadge p={t.priority} /></td>
                <td>
                  <StatusBadge s={t.status} />
                  {t.status === 'pending_approval' && t.pendingApproverName && (
                    <div className="muted" style={{ fontSize: 11, marginTop: 3, whiteSpace: 'nowrap' }}>
                      ⏳ {tr('awaitingApprovalOf')} {t.pendingApproverName}
                    </div>
                  )}
                </td>
                <td><SlaBadge state={slaState(t)} /></td>
                <td>{t.assignee ? <Avatar id={t.assignee} sm /> : <span className="muted">—</span>}</td>
                <td className="muted" style={{ whiteSpace: 'nowrap' }}>{timeAgo(t.createdAt, lang)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {visible.length === 0 && <div className="empty">{tr('noTickets')}</div>}
      </div>

      {openNew && <NewTicketModal onClose={() => setOpenNew(false)} />}
      {sel && <Drawer ticket={sel} onClose={() => setSel(null)} />}
    </div>
  );
}
