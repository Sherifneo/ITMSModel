import React, { useEffect, useState } from 'react';
import { useStore } from '../store.jsx';
import { Avatar, Modal, UserPicker } from '../ui.jsx';
import { DEPARTMENTS, SECTIONS, CATEGORIES, SLA, PRIORITY_MATRIX, deptName, sectionName, ROLE_CAPABILITIES, ROLE_ORDER } from '../data.js';
import { downloadCsv, csvFilename } from '../csv.js';

const EDITABLE_ROLES = ['admin', 'ict_manager', 'section_manager', 'dept_head', 'agent', 'staff', 'auditor'];

function EditUserModal({ target, onClose }) {
  const { tr, lang, user, updateUser, setUserPassword } = useStore();
  const [personnelNumber, setPersonnelNumber] = useState(target.personnel_number || '');
  const [titleEn, setTitleEn] = useState(target.title_en || '');
  const [titleAr, setTitleAr] = useState(target.title_ar || '');
  const [deptCode, setDeptCode] = useState(target.dept_code);
  const [sectionCode, setSectionCode] = useState(target.section_code || '');
  const [role, setRole] = useState(target.role);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwErr, setPwErr] = useState('');
  const [pwDone, setPwDone] = useState(false);
  const sections = SECTIONS.filter((s) => s.dept === deptCode);

  const submit = async () => {
    setBusy(true); setErr('');
    try {
      await updateUser(target.id, {
        personnelNumber: personnelNumber.trim(), titleEn: titleEn.trim(), titleAr: titleAr.trim(),
        deptCode, sectionCode: sectionCode || null, role,
      });
      onClose();
    } catch (ex) { setErr(ex.message); setBusy(false); }
  };

  return (
    <Modal title={tr('editUser')} sub={lang === 'ar' ? target.name_ar : target.name_en} onClose={onClose}>
      <label className="fld">{tr('personnelNumber')}</label>
      <input className="input" value={personnelNumber} onChange={(e) => setPersonnelNumber(e.target.value)} />

      <div className="grid2b" style={{ marginTop: 0 }}>
        <div>
          <label className="fld">{tr('title')} (EN)</label>
          <input className="input" value={titleEn} onChange={(e) => setTitleEn(e.target.value)} />
        </div>
        <div>
          <label className="fld">{tr('title')} (AR)</label>
          <input className="input" dir="rtl" value={titleAr} onChange={(e) => setTitleAr(e.target.value)} />
        </div>
      </div>

      <div className="grid2b">
        <div>
          <label className="fld">{tr('department')}</label>
          <select className="select" value={deptCode}
            onChange={(e) => { setDeptCode(e.target.value); setSectionCode(''); }}>
            {DEPARTMENTS.map((d) => (
              <option key={d.code} value={d.code}>{lang === 'ar' ? d.ar : d.en}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="fld">{tr('section')}</label>
          <select className="select" value={sectionCode || ''} onChange={(e) => setSectionCode(e.target.value)}>
            <option value="">—</option>
            {sections.map((s) => (
              <option key={s.code} value={s.code}>{lang === 'ar' ? s.ar : s.en}</option>
            ))}
          </select>
        </div>
      </div>

      <label className="fld">{tr('role')}</label>
      <select className="select" value={role} disabled={target.id === user.id} onChange={(e) => setRole(e.target.value)}>
        {EDITABLE_ROLES.map((r) => (
          <option key={r} value={r}>{tr(`role_${r}`)}</option>
        ))}
      </select>
      {target.id === user.id && <div className="hint">{tr('cannotChangeOwnRole')}</div>}

      <div style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid var(--hairline)' }}>
        {changingPassword ? (
          <>
            <label className="fld">{tr('newPassword')}</label>
            <input className="input" type="text" autoFocus value={newPassword}
              onChange={(e) => { setNewPassword(e.target.value); setPwDone(false); }} />
            <div className="row" style={{ marginTop: 8, gap: 8 }}>
              <button className="btn sm" disabled={pwBusy}
                onClick={() => { setChangingPassword(false); setNewPassword(''); setPwErr(''); setPwDone(false); }}>
                {tr('cancel')}
              </button>
              <button className="btn sm primary" disabled={pwBusy || !newPassword}
                onClick={async () => {
                  setPwBusy(true); setPwErr(''); setPwDone(false);
                  try { await setUserPassword(target.id, newPassword); setPwDone(true); setNewPassword(''); }
                  catch (e) { setPwErr(e.message); }
                  finally { setPwBusy(false); }
                }}>
                {pwBusy ? '…' : tr('setPassword')}
              </button>
            </div>
            {pwErr && <div className="hint" style={{ color: 'var(--danger)', marginTop: 6 }}>{pwErr}</div>}
            {pwDone && <div className="hint" style={{ color: 'var(--ok)', marginTop: 6 }}>{tr('passwordChanged')}</div>}
          </>
        ) : (
          <button className="btn sm ghost" onClick={() => setChangingPassword(true)}>🔑 {tr('changePassword')}</button>
        )}
      </div>

      {err && <div className="hint" style={{ color: 'var(--danger)', marginTop: 8 }}>{err}</div>}
      <div className="modal-actions">
        <button className="btn" onClick={onClose} disabled={busy}>{tr('cancel')}</button>
        <button className="btn primary" disabled={busy} onClick={submit}>{busy ? '…' : tr('save')}</button>
      </div>
    </Modal>
  );
}

// ------------------------------------------------------------ department CRUD
function DepartmentModal({ target, onClose }) {
  const { tr, createDepartment, updateDepartment } = useStore();
  const [code, setCode] = useState(target?.code || '');
  const [nameEn, setNameEn] = useState(target?.name_en || '');
  const [nameAr, setNameAr] = useState(target?.name_ar || '');
  const [active, setActive] = useState(target ? !!target.active : true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [warning, setWarning] = useState('');

  const submit = async () => {
    setBusy(true); setErr(''); setWarning('');
    try {
      if (target) {
        const r = await updateDepartment(target.code, { nameEn: nameEn.trim(), nameAr: nameAr.trim(), active });
        if (r.activeChildren) {
          setWarning(`${tr('activeChildrenWarning')} (${Object.values(r.activeChildren)[0]})`);
          setBusy(false);
          return;
        }
      } else {
        await createDepartment({ code: code.trim().toUpperCase(), nameEn: nameEn.trim(), nameAr: nameAr.trim() });
      }
      onClose();
    } catch (ex) { setErr(ex.message); setBusy(false); }
  };

  return (
    <Modal title={target ? tr('edit') : tr('addDepartment')} sub={target?.name_en} onClose={onClose}>
      <label className="fld">{tr('code')}</label>
      <input className="input" value={code} disabled={!!target}
        onChange={(e) => setCode(e.target.value.toUpperCase())} />
      {target && <div className="hint">{tr('codeImmutableHint')}</div>}

      <div className="grid2b" style={{ marginTop: 0 }}>
        <div>
          <label className="fld">{tr('name')} (EN)</label>
          <input className="input" value={nameEn} onChange={(e) => setNameEn(e.target.value)} />
        </div>
        <div>
          <label className="fld">{tr('name')} (AR)</label>
          <input className="input" dir="rtl" value={nameAr} onChange={(e) => setNameAr(e.target.value)} />
        </div>
      </div>

      {target && (
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 12 }}>
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> {tr('active')}
        </label>
      )}

      {warning && <div className="hint" style={{ color: 'var(--warn)', marginTop: 8 }}>⚠️ {warning}</div>}
      {err && <div className="hint" style={{ color: 'var(--danger)', marginTop: 8 }}>{err}</div>}
      <div className="modal-actions">
        <button className="btn" onClick={onClose} disabled={busy}>{tr('cancel')}</button>
        <button className="btn primary" disabled={busy || !code.trim() || !nameEn.trim() || !nameAr.trim()} onClick={submit}>
          {busy ? '…' : tr('save')}
        </button>
      </div>
    </Modal>
  );
}

function SectionModal({ target, onClose }) {
  const { tr, createSection, updateSection } = useStore();
  const [code, setCode] = useState(target?.code || '');
  const [deptCode, setDeptCode] = useState(target?.dept_code || DEPARTMENTS[0]?.code || '');
  const [nameEn, setNameEn] = useState(target?.name_en || '');
  const [nameAr, setNameAr] = useState(target?.name_ar || '');
  const [active, setActive] = useState(target ? !!target.active : true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [warning, setWarning] = useState('');

  const submit = async () => {
    setBusy(true); setErr(''); setWarning('');
    try {
      if (target) {
        const r = await updateSection(target.code, { nameEn: nameEn.trim(), nameAr: nameAr.trim(), active });
        if (r.activeChildren) {
          setWarning(`${tr('activeChildrenWarning')} (${Object.values(r.activeChildren)[0]})`);
          setBusy(false);
          return;
        }
      } else {
        await createSection({ code: code.trim().toUpperCase(), deptCode, nameEn: nameEn.trim(), nameAr: nameAr.trim() });
      }
      onClose();
    } catch (ex) { setErr(ex.message); setBusy(false); }
  };

  return (
    <Modal title={target ? tr('edit') : tr('addSection')} sub={target?.name_en} onClose={onClose}>
      <label className="fld">{tr('code')}</label>
      <input className="input" value={code} disabled={!!target}
        onChange={(e) => setCode(e.target.value.toUpperCase())} />
      {target && <div className="hint">{tr('codeImmutableHint')}</div>}

      <label className="fld">{tr('department')}</label>
      <select className="select" value={deptCode} disabled={!!target} onChange={(e) => setDeptCode(e.target.value)}>
        {DEPARTMENTS.map((d) => <option key={d.code} value={d.code}>{d.code} — {d.en}</option>)}
      </select>

      <div className="grid2b" style={{ marginTop: 0 }}>
        <div>
          <label className="fld">{tr('name')} (EN)</label>
          <input className="input" value={nameEn} onChange={(e) => setNameEn(e.target.value)} />
        </div>
        <div>
          <label className="fld">{tr('name')} (AR)</label>
          <input className="input" dir="rtl" value={nameAr} onChange={(e) => setNameAr(e.target.value)} />
        </div>
      </div>

      {target && (
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 12 }}>
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> {tr('active')}
        </label>
      )}

      {warning && <div className="hint" style={{ color: 'var(--warn)', marginTop: 8 }}>⚠️ {warning}</div>}
      {err && <div className="hint" style={{ color: 'var(--danger)', marginTop: 8 }}>{err}</div>}
      <div className="modal-actions">
        <button className="btn" onClick={onClose} disabled={busy}>{tr('cancel')}</button>
        <button className="btn primary" disabled={busy || !code.trim() || !nameEn.trim() || !nameAr.trim() || !deptCode} onClick={submit}>
          {busy ? '…' : tr('save')}
        </button>
      </div>
    </Modal>
  );
}

function CategoryModal({ target, sections, onClose }) {
  const { tr, createCategory, updateCategory } = useStore();
  const [code, setCode] = useState(target?.code || '');
  const [sectionCode, setSectionCode] = useState(target?.section_code || sections[0]?.code || '');
  const [nameEn, setNameEn] = useState(target?.name_en || '');
  const [nameAr, setNameAr] = useState(target?.name_ar || '');
  const [icon, setIcon] = useState(target?.icon || '');
  const [active, setActive] = useState(target ? !!target.active : true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [warning, setWarning] = useState('');

  const submit = async () => {
    setBusy(true); setErr(''); setWarning('');
    try {
      if (target) {
        const r = await updateCategory(target.code, { nameEn: nameEn.trim(), nameAr: nameAr.trim(), icon: icon.trim(), active });
        if (r.activeChildren) {
          setWarning(`${tr('activeChildrenWarning')} (${Object.values(r.activeChildren)[0]})`);
          setBusy(false);
          return;
        }
      } else {
        await createCategory({ code: code.trim().toUpperCase(), sectionCode, nameEn: nameEn.trim(), nameAr: nameAr.trim(), icon: icon.trim() });
      }
      onClose();
    } catch (ex) { setErr(ex.message); setBusy(false); }
  };

  return (
    <Modal title={target ? tr('edit') : tr('addCategory')} sub={target?.name_en} onClose={onClose}>
      <label className="fld">{tr('code')}</label>
      <input className="input" value={code} disabled={!!target}
        onChange={(e) => setCode(e.target.value.toUpperCase())} />
      {target && <div className="hint">{tr('codeImmutableHint')}</div>}

      <label className="fld">{tr('section')}</label>
      <select className="select" value={sectionCode} disabled={!!target} onChange={(e) => setSectionCode(e.target.value)}>
        {sections.map((s) => <option key={s.code} value={s.code}>{s.code} — {s.name_en}</option>)}
      </select>

      <div className="grid2b" style={{ marginTop: 0 }}>
        <div>
          <label className="fld">{tr('name')} (EN)</label>
          <input className="input" value={nameEn} onChange={(e) => setNameEn(e.target.value)} />
        </div>
        <div>
          <label className="fld">{tr('name')} (AR)</label>
          <input className="input" dir="rtl" value={nameAr} onChange={(e) => setNameAr(e.target.value)} />
        </div>
      </div>

      <label className="fld">Icon (emoji)</label>
      <input className="input" value={icon} maxLength={4} onChange={(e) => setIcon(e.target.value)} />

      {target && (
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 12 }}>
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> {tr('active')}
        </label>
      )}

      {warning && <div className="hint" style={{ color: 'var(--warn)', marginTop: 8 }}>⚠️ {warning}</div>}
      {err && <div className="hint" style={{ color: 'var(--danger)', marginTop: 8 }}>{err}</div>}
      <div className="modal-actions">
        <button className="btn" onClick={onClose} disabled={busy}>{tr('cancel')}</button>
        <button className="btn primary" disabled={busy || !code.trim() || !nameEn.trim() || !nameAr.trim() || !sectionCode} onClick={submit}>
          {busy ? '…' : tr('save')}
        </button>
      </div>
    </Modal>
  );
}

// Department for a step is always the subcategory's real owning
// department (category → section → dept), never a free pick — the
// backend derives and enforces the same thing server-side, so offering
// a department dropdown here would only invite a mismatch it will 400
// on anyway.
function ApprovalChainPanel({ subcategoryCode, categoryCode }) {
  const { tr, lang, listApprovalSteps, addApprovalStep, removeApprovalStep } = useStore();
  const [steps, setSteps] = useState([]);
  const [stepApprover, setStepApprover] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const category = CATEGORIES.find((c) => c.code === categoryCode);
  const section = SECTIONS.find((s) => s.code === category?.section);
  const deptCode = section?.dept;

  const load = () => listApprovalSteps(subcategoryCode).then((r) => setSteps(r.steps));
  useEffect(() => { load(); }, [subcategoryCode]);

  const addStep = async () => {
    if (!stepApprover) return;
    setBusy(true); setErr('');
    try {
      await addApprovalStep(subcategoryCode, { approverUserId: stepApprover });
      await load();
      setStepApprover(null);
    } catch (ex) { setErr(ex.message); } finally { setBusy(false); }
  };
  const deleteStep = async (id) => {
    setBusy(true); setErr('');
    try { await removeApprovalStep(subcategoryCode, id); await load(); }
    catch (ex) { setErr(ex.message); } finally { setBusy(false); }
  };

  return (
    <div style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid var(--hairline)' }}>
      <label className="fld">{tr('approvalChainSteps')}</label>
      <div className="hint" style={{ marginBottom: 8 }}>{tr('approvalChainStepsHint')}</div>

      {steps.length === 0 && <div className="hint" style={{ marginBottom: 6 }}>{tr('noApprovalSteps')}</div>}
      {steps.map((s) => (
        <div key={s.id} className="row" style={{ gap: 8, marginBottom: 6 }}>
          <span className="ktag">{s.step_order}</span>
          <span style={{ fontSize: 12.5, flex: 1 }}>
            {deptName(s.dept_code, lang)} — {lang === 'ar' ? s.approver_name_ar : s.approver_name_en}
          </span>
          <button className="btn sm danger" disabled={busy} onClick={() => deleteStep(s.id)}>✕</button>
        </div>
      ))}

      <div className="row" style={{ marginTop: 8, gap: 8 }}>
        <div style={{ flex: 1 }}>
          <UserPicker value={stepApprover} onChange={setStepApprover}
            filter={(u) => u.dept_code === deptCode} placeholder={tr('selectUser')} />
        </div>
      </div>
      <div className="hint" style={{ marginTop: 4 }}>{tr('approvalStepDeptNote')} <b>{deptName(deptCode, lang)}</b></div>
      {err && <div className="hint" style={{ color: 'var(--danger)', marginTop: 8 }}>{err}</div>}
      <button className="btn sm ghost" style={{ marginTop: 8 }} disabled={!stepApprover || busy}
        onClick={addStep}>＋ {tr('addApprovalStep')}</button>
    </div>
  );
}

function SubcategoryModal({ target, categories, onClose }) {
  const { tr, createSubcategory, updateSubcategory } = useStore();
  const [code, setCode] = useState(target?.code || '');
  const [categoryCode, setCategoryCode] = useState(target?.category_code || categories[0]?.code || '');
  const [nameEn, setNameEn] = useState(target?.name_en || '');
  const [nameAr, setNameAr] = useState(target?.name_ar || '');
  const [requiresApproval, setRequiresApproval] = useState(target ? !!target.requires_approval : false);
  const [active, setActive] = useState(target ? !!target.active : true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async () => {
    setBusy(true); setErr('');
    try {
      if (target) {
        await updateSubcategory(target.code, { nameEn: nameEn.trim(), nameAr: nameAr.trim(), requiresApproval, active });
      } else {
        await createSubcategory({ code: code.trim().toUpperCase(), categoryCode, nameEn: nameEn.trim(), nameAr: nameAr.trim(), requiresApproval });
      }
      onClose();
    } catch (ex) { setErr(ex.message); setBusy(false); }
  };

  return (
    <Modal title={target ? tr('edit') : tr('addSubcategory')} sub={target?.name_en} onClose={onClose}>
      <label className="fld">{tr('code')}</label>
      <input className="input" value={code} disabled={!!target}
        onChange={(e) => setCode(e.target.value.toUpperCase())} />
      {target && <div className="hint">{tr('codeImmutableHint')}</div>}

      <label className="fld">{tr('category1')}</label>
      <select className="select" value={categoryCode} disabled={!!target} onChange={(e) => setCategoryCode(e.target.value)}>
        {categories.map((c) => <option key={c.code} value={c.code}>{c.code} — {c.name_en}</option>)}
      </select>

      <div className="grid2b" style={{ marginTop: 0 }}>
        <div>
          <label className="fld">{tr('name')} (EN)</label>
          <input className="input" value={nameEn} onChange={(e) => setNameEn(e.target.value)} />
        </div>
        <div>
          <label className="fld">{tr('name')} (AR)</label>
          <input className="input" dir="rtl" value={nameAr} onChange={(e) => setNameAr(e.target.value)} />
        </div>
      </div>

      <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 12 }}>
        <input type="checkbox" checked={requiresApproval} onChange={(e) => setRequiresApproval(e.target.checked)} /> {tr('requiresApproval')}
      </label>
      {target && (
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 12 }}>
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> {tr('active')}
        </label>
      )}

      {target && <ApprovalChainPanel subcategoryCode={target.code} categoryCode={categoryCode} />}

      {err && <div className="hint" style={{ color: 'var(--danger)', marginTop: 8 }}>{err}</div>}
      <div className="modal-actions">
        <button className="btn" onClick={onClose} disabled={busy}>{tr('cancel')}</button>
        <button className="btn primary" disabled={busy || !code.trim() || !nameEn.trim() || !nameAr.trim() || !categoryCode} onClick={submit}>
          {busy ? '…' : tr('save')}
        </button>
      </div>
    </Modal>
  );
}

const ESCALATION_ROLES = ['section_manager', 'dept_head', 'ict_manager', 'admin'];

function EscalationLevelModal({ level, current, onClose }) {
  const { tr, updateEscalationLevel } = useStore();
  const [role, setRole] = useState(current.role);
  const [hours, setHours] = useState(current.hours_before_next_level ?? '');
  const [terminal, setTerminal] = useState(current.hours_before_next_level == null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async () => {
    setBusy(true); setErr('');
    try {
      await updateEscalationLevel(level, { role, hoursBeforeNextLevel: terminal ? null : Number(hours) });
      onClose();
    } catch (ex) { setErr(ex.message); setBusy(false); }
  };

  return (
    <Modal title={tr('editEscalationLevel')} sub={`${tr('level')} ${level}`} onClose={onClose}>
      <label className="fld">{tr('role')}</label>
      <select className="select" value={role} onChange={(e) => setRole(e.target.value)}>
        {ESCALATION_ROLES.map((r) => <option key={r} value={r}>{tr(`role_${r}`)}</option>)}
      </select>

      <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 14 }}>
        <input type="checkbox" checked={terminal} onChange={(e) => setTerminal(e.target.checked)} />
        {tr('terminalLevel')}
      </label>
      {!terminal && (
        <>
          <label className="fld">{tr('hoursBeforeNextLevel')}</label>
          <input className="input" type="number" min="0.5" step="0.5" value={hours} onChange={(e) => setHours(e.target.value)} />
        </>
      )}

      {err && <div className="hint" style={{ color: 'var(--danger)', marginTop: 8 }}>{err}</div>}
      <div className="modal-actions">
        <button className="btn" onClick={onClose} disabled={busy}>{tr('cancel')}</button>
        <button className="btn primary" disabled={busy || (!terminal && !hours)} onClick={submit}>
          {busy ? '…' : tr('save')}
        </button>
      </div>
    </Modal>
  );
}

function SlaModal({ priority, current, onClose }) {
  const { tr, updateSla } = useStore();
  const [responseHours, setResponseHours] = useState(current.response);
  const [resolutionHours, setResolutionHours] = useState(current.resolution);
  const [clock, setClock] = useState(current.clock === '24/7' ? '24x7' : 'business');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async () => {
    setBusy(true); setErr('');
    try {
      await updateSla(priority, {
        responseHours: Number(responseHours), resolutionHours: Number(resolutionHours), clock,
      });
      onClose();
    } catch (ex) { setErr(ex.message); setBusy(false); }
  };

  return (
    <Modal title={tr('editSla')} sub={priority} onClose={onClose}>
      <div className="grid2b" style={{ marginTop: 0 }}>
        <div>
          <label className="fld">{tr('responseHoursLabel')}</label>
          <input className="input" type="number" min="0.5" step="0.5" value={responseHours}
            onChange={(e) => setResponseHours(e.target.value)} />
        </div>
        <div>
          <label className="fld">{tr('resolutionHoursLabel')}</label>
          <input className="input" type="number" min="0.5" step="0.5" value={resolutionHours}
            onChange={(e) => setResolutionHours(e.target.value)} />
        </div>
      </div>

      <label className="fld">{tr('clock')}</label>
      <div className="seg">
        <button className={clock === '24x7' ? 'on' : ''} onClick={() => setClock('24x7')}>{tr('clock247')}</button>
        <button className={clock === 'business' ? 'on' : ''} onClick={() => setClock('business')}>{tr('clockBusiness')}</button>
      </div>

      <div className="hint" style={{ marginTop: 12 }}>{tr('slaEditedNote')}</div>
      {err && <div className="hint" style={{ color: 'var(--danger)', marginTop: 8 }}>{err}</div>}
      <div className="modal-actions">
        <button className="btn" onClick={onClose} disabled={busy}>{tr('cancel')}</button>
        <button className="btn primary" disabled={busy || !responseHours || !resolutionHours} onClick={submit}>
          {busy ? '…' : tr('save')}
        </button>
      </div>
    </Modal>
  );
}

const ASSET_TYPES = ['laptop', 'desktop', 'printer', 'monitor', 'mobile', 'server', 'network_device', 'other'];
const ASSET_STATUSES = ['in_use', 'in_stock', 'under_repair', 'retired'];
const CI_TYPES = ['application', 'system', 'server', 'database', 'network_device', 'integration', 'azure_service', 'other'];
const CI_STATUSES = ['active', 'maintenance', 'retired'];

function AssetModal({ target, onClose }) {
  const { tr, createAsset, updateAsset } = useStore();
  const [assetTag, setAssetTag] = useState(target?.asset_tag || '');
  const [type, setType] = useState(target?.type || ASSET_TYPES[0]);
  const [manufacturer, setManufacturer] = useState(target?.manufacturer || '');
  const [model, setModel] = useState(target?.model || '');
  const [serial, setSerial] = useState(target?.serial || '');
  const [location, setLocation] = useState(target?.location || '');
  const [status, setStatus] = useState(target?.status || 'in_use');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async () => {
    setBusy(true); setErr('');
    try {
      const body = { manufacturer, model, serial, location, status };
      if (target) await updateAsset(target.id, body);
      else await createAsset({ assetTag, type, ...body });
      onClose();
    } catch (ex) { setErr(ex.message); setBusy(false); }
  };

  return (
    <Modal title={target ? tr('editAsset') : tr('addAsset')} onClose={onClose}>
      <label className="fld">{tr('assetTag')}</label>
      <input className="input" value={assetTag} disabled={!!target} onChange={(e) => setAssetTag(e.target.value)} />
      <label className="fld">{tr('assetType')}</label>
      <select className="select" value={type} disabled={!!target} onChange={(e) => setType(e.target.value)}>
        {ASSET_TYPES.map((t) => <option key={t} value={t}>{tr(`assetType_${t}`)}</option>)}
      </select>
      <div className="grid2b" style={{ marginTop: 0 }}>
        <div>
          <label className="fld">{tr('manufacturer')}</label>
          <input className="input" value={manufacturer} onChange={(e) => setManufacturer(e.target.value)} />
        </div>
        <div>
          <label className="fld">{tr('model')}</label>
          <input className="input" value={model} onChange={(e) => setModel(e.target.value)} />
        </div>
      </div>
      <label className="fld">{tr('serial')}</label>
      <input className="input" value={serial} onChange={(e) => setSerial(e.target.value)} />
      <label className="fld">{tr('location')}</label>
      <input className="input" value={location} onChange={(e) => setLocation(e.target.value)} />
      <label className="fld">{tr('status')}</label>
      <select className="select" value={status} onChange={(e) => setStatus(e.target.value)}>
        {ASSET_STATUSES.map((s) => <option key={s} value={s}>{tr(`assetStatus_${s}`)}</option>)}
      </select>
      {err && <div className="hint" style={{ color: 'var(--danger)', marginTop: 8 }}>{err}</div>}
      <div className="modal-actions">
        <button className="btn" onClick={onClose} disabled={busy}>{tr('cancel')}</button>
        <button className="btn primary" disabled={busy || !assetTag.trim()} onClick={submit}>{busy ? '…' : tr('save')}</button>
      </div>
    </Modal>
  );
}

function ConfigurationItemModal({ target, onClose }) {
  const { tr, createConfigurationItem, updateConfigurationItem } = useStore();
  const [name, setName] = useState(target?.name || '');
  const [type, setType] = useState(target?.type || CI_TYPES[0]);
  const [status, setStatus] = useState(target?.status || 'active');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async () => {
    setBusy(true); setErr('');
    try {
      if (target) await updateConfigurationItem(target.id, { status });
      else await createConfigurationItem({ name, type, status });
      onClose();
    } catch (ex) { setErr(ex.message); setBusy(false); }
  };

  return (
    <Modal title={target ? tr('editConfigurationItem') : tr('addConfigurationItem')} onClose={onClose}>
      <label className="fld">{tr('name')}</label>
      <input className="input" value={name} disabled={!!target} onChange={(e) => setName(e.target.value)} />
      <label className="fld">{tr('ciType')}</label>
      <select className="select" value={type} disabled={!!target} onChange={(e) => setType(e.target.value)}>
        {CI_TYPES.map((t) => <option key={t} value={t}>{tr(`ciType_${t}`)}</option>)}
      </select>
      <label className="fld">{tr('status')}</label>
      <select className="select" value={status} onChange={(e) => setStatus(e.target.value)}>
        {CI_STATUSES.map((s) => <option key={s} value={s}>{tr(`ciStatus_${s}`)}</option>)}
      </select>
      {err && <div className="hint" style={{ color: 'var(--danger)', marginTop: 8 }}>{err}</div>}
      <div className="modal-actions">
        <button className="btn" onClick={onClose} disabled={busy}>{tr('cancel')}</button>
        <button className="btn primary" disabled={busy || !name.trim()} onClick={submit}>{busy ? '…' : tr('save')}</button>
      </div>
    </Modal>
  );
}

function DutyTypeModal({ target, onClose }) {
  const { tr, createRotaDutyType, updateRotaDutyType } = useStore();
  const [code, setCode] = useState(target?.code || '');
  const [nameEn, setNameEn] = useState(target?.name_en || '');
  const [nameAr, setNameAr] = useState(target?.name_ar || '');
  const [color, setColor] = useState(target?.color || '#4f7cff');
  const [defaultStartTime, setDefaultStartTime] = useState(target?.default_start_time?.slice(0, 5) || '');
  const [defaultEndTime, setDefaultEndTime] = useState(target?.default_end_time?.slice(0, 5) || '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async () => {
    setBusy(true); setErr('');
    try {
      const body = { nameEn, nameAr, color, defaultStartTime: defaultStartTime || null, defaultEndTime: defaultEndTime || null };
      if (target) await updateRotaDutyType(target.id, body);
      else await createRotaDutyType({ code, ...body });
      onClose();
    } catch (ex) { setErr(ex.message); setBusy(false); }
  };

  return (
    <Modal title={target ? tr('editDutyType') : tr('addDutyType')} onClose={onClose}>
      <label className="fld">{tr('code')}</label>
      <input className="input" value={code} disabled={!!target} onChange={(e) => setCode(e.target.value)} />
      <div className="grid2b" style={{ marginTop: 0 }}>
        <div>
          <label className="fld">{tr('name')} (EN)</label>
          <input className="input" value={nameEn} onChange={(e) => setNameEn(e.target.value)} />
        </div>
        <div>
          <label className="fld">{tr('name')} (AR)</label>
          <input className="input" dir="rtl" value={nameAr} onChange={(e) => setNameAr(e.target.value)} />
        </div>
      </div>
      <div className="grid2b" style={{ marginTop: 0 }}>
        <div>
          <label className="fld">{tr('startTime')}</label>
          <input className="input" type="time" value={defaultStartTime} onChange={(e) => setDefaultStartTime(e.target.value)} />
        </div>
        <div>
          <label className="fld">{tr('endTime')}</label>
          <input className="input" type="time" value={defaultEndTime} onChange={(e) => setDefaultEndTime(e.target.value)} />
        </div>
      </div>
      <label className="fld">{tr('color')}</label>
      <input className="input" type="color" value={color} onChange={(e) => setColor(e.target.value)} style={{ maxWidth: 80 }} />
      {err && <div className="hint" style={{ color: 'var(--danger)', marginTop: 8 }}>{err}</div>}
      <div className="modal-actions">
        <button className="btn" onClick={onClose} disabled={busy}>{tr('cancel')}</button>
        <button className="btn primary" disabled={busy || !code.trim() || !nameEn.trim() || !nameAr.trim()} onClick={submit}>
          {busy ? '…' : tr('save')}
        </button>
      </div>
    </Modal>
  );
}

function RotaLocationModal({ target, onClose }) {
  const { tr, createRotaLocation, updateRotaLocation } = useStore();
  const [nameEn, setNameEn] = useState(target?.name_en || '');
  const [nameAr, setNameAr] = useState(target?.name_ar || '');
  const [deptCode, setDeptCode] = useState(target?.dept_code || '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async () => {
    setBusy(true); setErr('');
    try {
      const body = { nameEn, nameAr, deptCode: deptCode || null };
      if (target) await updateRotaLocation(target.id, body);
      else await createRotaLocation(body);
      onClose();
    } catch (ex) { setErr(ex.message); setBusy(false); }
  };

  return (
    <Modal title={target ? tr('editLocation') : tr('addLocation')} onClose={onClose}>
      <div className="grid2b" style={{ marginTop: 0 }}>
        <div>
          <label className="fld">{tr('name')} (EN)</label>
          <input className="input" value={nameEn} onChange={(e) => setNameEn(e.target.value)} />
        </div>
        <div>
          <label className="fld">{tr('name')} (AR)</label>
          <input className="input" dir="rtl" value={nameAr} onChange={(e) => setNameAr(e.target.value)} />
        </div>
      </div>
      <label className="fld">{tr('department')}</label>
      <select className="select" value={deptCode} onChange={(e) => setDeptCode(e.target.value)}>
        <option value="">—</option>
        {DEPARTMENTS.map((d) => <option key={d.code} value={d.code}>{d.en}</option>)}
      </select>
      {err && <div className="hint" style={{ color: 'var(--danger)', marginTop: 8 }}>{err}</div>}
      <div className="modal-actions">
        <button className="btn" onClick={onClose} disabled={busy}>{tr('cancel')}</button>
        <button className="btn primary" disabled={busy || !nameEn.trim() || !nameAr.trim()} onClick={submit}>
          {busy ? '…' : tr('save')}
        </button>
      </div>
    </Modal>
  );
}

const PATTERN_WEEKDAYS = [
  { n: 1, key: 'mon' }, { n: 2, key: 'tue' }, { n: 3, key: 'wed' }, { n: 4, key: 'thu' },
  { n: 5, key: 'fri' }, { n: 6, key: 'sat' }, { n: 7, key: 'sun' },
];

function emptyPatternDay(dayOfWeek) {
  return { dayOfWeek, dutyTypeId: '', locationId: '', startTime: '08:00', endTime: '16:00', isOff: false };
}
function emptyPatternWeek(weekNumber) {
  return { weekNumber, days: PATTERN_WEEKDAYS.map((d) => emptyPatternDay(d.n)) };
}

// Admin-only, one-time-per-pattern setup: build a day-level rotation
// (each weekday of each week can carry its own duty/location/time, or
// be OFF). Supervisors never see this form — they only use the
// 3-field-plus-preview "Apply Pattern" flow in Rota.jsx.
function PatternModal({ target, onClose }) {
  const { tr, createRotaPattern, updateRotaPattern, rotaDutyTypes, rotaLocations } = useStore();
  const [nameEn, setNameEn] = useState(target?.name_en || '');
  const [nameAr, setNameAr] = useState(target?.name_ar || '');
  const [deptCode, setDeptCode] = useState(target?.dept_code || '');
  const [cycleWeeks, setCycleWeeks] = useState(target?.cycle_weeks || 1);
  const [weeks, setWeeks] = useState(() => {
    if (target?.weeks?.length) {
      return target.weeks.map((w) => ({
        weekNumber: w.week_number,
        days: PATTERN_WEEKDAYS.map((wd) => {
          const day = (w.days || []).find((d) => d.day_of_week === wd.n);
          return day
            ? {
              dayOfWeek: wd.n, dutyTypeId: day.duty_type_id || '', locationId: day.location_id || '',
              startTime: day.start_time?.slice(0, 5) || '08:00', endTime: day.end_time?.slice(0, 5) || '16:00',
              isOff: !!day.is_off,
            }
            : emptyPatternDay(wd.n);
        }),
      }));
    }
    return [emptyPatternWeek(1)];
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const setDay = (weekIdx, dayIdx, patch) => {
    setWeeks((ws) => ws.map((w, wi) => (wi !== weekIdx ? w : {
      ...w, days: w.days.map((d, di) => (di !== dayIdx ? d : { ...d, ...patch })),
    })));
  };
  const addWeek = () => setWeeks((ws) => [...ws, emptyPatternWeek(ws.length + 1)]);
  const removeWeek = () => setWeeks((ws) => ws.slice(0, -1));

  const submit = async () => {
    setBusy(true); setErr('');
    try {
      const body = {
        nameEn, nameAr, deptCode: deptCode || null, cycleWeeks: Number(cycleWeeks),
        weeks: weeks.map((w) => ({
          weekNumber: w.weekNumber,
          days: w.days.map((d) => ({
            dayOfWeek: d.dayOfWeek, isOff: d.isOff,
            dutyTypeId: d.isOff ? null : (d.dutyTypeId ? Number(d.dutyTypeId) : null),
            locationId: d.isOff ? null : (d.locationId ? Number(d.locationId) : null),
            startTime: d.isOff ? null : `${d.startTime}:00`,
            endTime: d.isOff ? null : `${d.endTime}:00`,
          })),
        })),
      };
      if (target) await updateRotaPattern(target.id, body);
      else await createRotaPattern(body);
      onClose();
    } catch (ex) { setErr(ex.message); setBusy(false); }
  };

  return (
    <Modal title={target ? tr('editPattern') : tr('addPattern')} onClose={onClose}>
      <div className="grid2b" style={{ marginTop: 0 }}>
        <div>
          <label className="fld">{tr('name')} (EN)</label>
          <input className="input" value={nameEn} onChange={(e) => setNameEn(e.target.value)} />
        </div>
        <div>
          <label className="fld">{tr('name')} (AR)</label>
          <input className="input" dir="rtl" value={nameAr} onChange={(e) => setNameAr(e.target.value)} />
        </div>
      </div>
      <div className="grid2b" style={{ marginTop: 0 }}>
        <div>
          <label className="fld">{tr('department')}</label>
          <select className="select" value={deptCode} onChange={(e) => setDeptCode(e.target.value)}>
            <option value="">—</option>
            {DEPARTMENTS.map((d) => <option key={d.code} value={d.code}>{d.en}</option>)}
          </select>
        </div>
        <div>
          <label className="fld">{tr('cycleWeeks')}</label>
          <input className="input" type="number" min="1" value={cycleWeeks} onChange={(e) => setCycleWeeks(e.target.value)} />
        </div>
      </div>

      {weeks.map((w, wi) => (
        <div key={w.weekNumber} className="panel glass" style={{ padding: 10, marginTop: 12 }}>
          <b style={{ fontSize: 12.5 }}>{tr('week')} {w.weekNumber}</b>
          {w.days.map((d, di) => (
            <div key={d.dayOfWeek} className="row" style={{ gap: 6, marginTop: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ minWidth: 40, fontSize: 12 }}>{tr(PATTERN_WEEKDAYS[di].key)}</span>
              <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11 }}>
                <input type="checkbox" checked={d.isOff} onChange={(e) => setDay(wi, di, { isOff: e.target.checked })} />
                {tr('off')}
              </label>
              {!d.isOff && (
                <>
                  <select className="select" style={{ maxWidth: 130 }} value={d.dutyTypeId}
                    onChange={(e) => setDay(wi, di, { dutyTypeId: e.target.value })}>
                    <option value="">—</option>
                    {rotaDutyTypes.map((dt) => <option key={dt.id} value={dt.id}>{dt.name_en}</option>)}
                  </select>
                  <select className="select" style={{ maxWidth: 130 }} value={d.locationId}
                    onChange={(e) => setDay(wi, di, { locationId: e.target.value })}>
                    <option value="">—</option>
                    {rotaLocations.map((l) => <option key={l.id} value={l.id}>{l.name_en}</option>)}
                  </select>
                  <input className="input" type="time" style={{ maxWidth: 100 }} value={d.startTime}
                    onChange={(e) => setDay(wi, di, { startTime: e.target.value })} />
                  <input className="input" type="time" style={{ maxWidth: 100 }} value={d.endTime}
                    onChange={(e) => setDay(wi, di, { endTime: e.target.value })} />
                </>
              )}
            </div>
          ))}
        </div>
      ))}
      <div className="row" style={{ marginTop: 10, gap: 8 }}>
        <button className="btn sm ghost" onClick={addWeek}>＋ {tr('week')}</button>
        {weeks.length > 1 && <button className="btn sm ghost" onClick={removeWeek}>－ {tr('week')}</button>}
      </div>

      {err && <div className="hint" style={{ color: 'var(--danger)', marginTop: 8 }}>{err}</div>}
      <div className="modal-actions">
        <button className="btn" onClick={onClose} disabled={busy}>{tr('cancel')}</button>
        <button className="btn primary" disabled={busy || !nameEn.trim() || !nameAr.trim()} onClick={submit}>
          {busy ? '…' : tr('save')}
        </button>
      </div>
    </Modal>
  );
}

function KbArticleModal({ target, onClose }) {
  const { tr, createKbArticle, updateKbArticle, subcategoriesRaw } = useStore();
  const [titleEn, setTitleEn] = useState(target?.title_en || '');
  const [titleAr, setTitleAr] = useState(target?.title_ar || '');
  const [subcategoryCode, setSubcategoryCode] = useState(target?.service_subcategory_code || '');
  const [symptoms, setSymptoms] = useState(target?.symptoms || '');
  const [resolution, setResolution] = useState(target?.resolution || '');
  const [workaround, setWorkaround] = useState(target?.workaround || '');
  const [status, setStatus] = useState(target?.status || 'draft');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async () => {
    setBusy(true); setErr('');
    try {
      const body = {
        titleEn, titleAr, serviceSubcategoryCode: subcategoryCode || null,
        symptoms, resolution, workaround, status,
      };
      if (target) await updateKbArticle(target.id, body);
      else await createKbArticle(body);
      onClose();
    } catch (ex) { setErr(ex.message); setBusy(false); }
  };

  return (
    <Modal title={target ? tr('editArticle') : tr('addArticle')} onClose={onClose}>
      <div className="grid2b" style={{ marginTop: 0 }}>
        <div>
          <label className="fld">{tr('name')} (EN)</label>
          <input className="input" value={titleEn} onChange={(e) => setTitleEn(e.target.value)} />
        </div>
        <div>
          <label className="fld">{tr('name')} (AR)</label>
          <input className="input" dir="rtl" value={titleAr} onChange={(e) => setTitleAr(e.target.value)} />
        </div>
      </div>
      <label className="fld">{tr('subcategory')}</label>
      <select className="select" value={subcategoryCode} onChange={(e) => setSubcategoryCode(e.target.value)}>
        <option value="">—</option>
        {subcategoriesRaw.map((s) => <option key={s.code} value={s.code}>{s.name_en}</option>)}
      </select>
      <label className="fld">{tr('symptoms')}</label>
      <textarea className="input" rows={2} value={symptoms} onChange={(e) => setSymptoms(e.target.value)} />
      <label className="fld">{tr('resolution')}</label>
      <textarea className="input" rows={3} value={resolution} onChange={(e) => setResolution(e.target.value)} />
      <label className="fld">{tr('workaround')}</label>
      <textarea className="input" rows={2} value={workaround} onChange={(e) => setWorkaround(e.target.value)} />
      <label className="fld">{tr('status')}</label>
      <select className="select" value={status} onChange={(e) => setStatus(e.target.value)}>
        {['draft', 'published', 'archived'].map((s) => <option key={s} value={s}>{tr(`kbStatus_${s}`)}</option>)}
      </select>
      {err && <div className="hint" style={{ color: 'var(--danger)', marginTop: 8 }}>{err}</div>}
      <div className="modal-actions">
        <button className="btn" onClick={onClose} disabled={busy}>{tr('cancel')}</button>
        <button className="btn primary" disabled={busy || !titleEn.trim() || !titleAr.trim() || !resolution.trim()} onClick={submit}>
          {busy ? '…' : tr('save')}
        </button>
      </div>
    </Modal>
  );
}

export default function Admin() {
  const {
    tr, lang, user, users, deptsRaw, sectionsRaw, categoriesRaw, subcategoriesRaw, updatePriorityMatrix,
    escalationTeam, addEscalationTeamMember, removeEscalationTeamMember, escalationLevelsRaw,
    assets, configurationItems, kbArticles, listKbArticles, rotaDutyTypes, rotaLocations, rotaPatterns,
  } = useStore();
  const [editingDutyType, setEditingDutyType] = useState(null);
  const [addingDutyType, setAddingDutyType] = useState(false);
  const [editingRotaLocation, setEditingRotaLocation] = useState(null);
  const [addingRotaLocation, setAddingRotaLocation] = useState(false);
  const [editingPattern, setEditingPattern] = useState(null);
  const [addingPattern, setAddingPattern] = useState(false);
  const [assetsAllArticles, setAssetsAllArticles] = useState([]);
  const [assetSubTab, setAssetSubTab] = useState('assets');
  const [editingAsset, setEditingAsset] = useState(null);
  const [addingAsset, setAddingAsset] = useState(false);
  const [editingCi, setEditingCi] = useState(null);
  const [addingCi, setAddingCi] = useState(false);
  const [editingArticle, setEditingArticle] = useState(null);
  const [addingArticle, setAddingArticle] = useState(false);
  const [escAddPick, setEscAddPick] = useState(null);
  const [tab, setTab] = useState('users');
  useEffect(() => {
    if (tab === 'assets') listKbArticles({}).then((r) => setAssetsAllArticles(r.articles)).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);
  const [editing, setEditing] = useState(null);
  const [userQuery, setUserQuery] = useState('');
  const [securityQuery, setSecurityQuery] = useState('');
  const [selectedRole, setSelectedRole] = useState('admin');
  const [editingDept, setEditingDept] = useState(null);
  const [addingDept, setAddingDept] = useState(false);
  const [editingSection, setEditingSection] = useState(null);
  const [addingSection, setAddingSection] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [addingCategory, setAddingCategory] = useState(false);
  const [editingSubcategory, setEditingSubcategory] = useState(null);
  const [addingSubcategory, setAddingSubcategory] = useState(false);
  const [editingSla, setEditingSla] = useState(null);
  const [editingEscalationLevel, setEditingEscalationLevel] = useState(null);
  const [categoryQuery, setCategoryQuery] = useState('');
  const [subcategoryQuery, setSubcategoryQuery] = useState('');
  const [selectedCategoryCode, setSelectedCategoryCode] = useState(null);
  const tabs = [['users', 'users'], ['security', 'security'], ['escalationTeam', 'escalationTeamTitle'], ['departments', 'departments'], ['catalog', 'categories'], ['sla', 'slaMatrix'], ['assets', 'assetsCisKb'], ['rota', 'rotaConfig']];

  const searchUsers = (list, query) => {
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((u) => {
      const dept = deptName(u.dept_code, lang) || '';
      const section = u.section_code ? sectionName(u.section_code, lang) : '';
      return [
        u.name_en, u.name_ar, u.email, u.personnel_number, u.title_en, u.title_ar,
        u.dept_code, u.section_code, dept, section, tr(`role_${u.role}`),
      ].some((v) => v && String(v).toLowerCase().includes(q));
    });
  };
  const filteredUsers = searchUsers(users, userQuery);
  const filteredSecurityUsers = searchUsers(users, securityQuery);
  const roleHasUser = (code) => users.some((u) => u.role === code);

  const filteredCategories = (() => {
    const q = categoryQuery.trim().toLowerCase();
    if (!q) return categoriesRaw;
    return categoriesRaw.filter((c) => [c.code, c.name_en, c.name_ar, sectionName(c.section_code, lang)]
      .some((v) => v && String(v).toLowerCase().includes(q)));
  })();
  const filteredSubcategories = (() => {
    let list = subcategoriesRaw;
    if (selectedCategoryCode) list = list.filter((s) => s.category_code === selectedCategoryCode);
    const q = subcategoryQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter((s) => {
      const cat = categoriesRaw.find((c) => c.code === s.category_code);
      return [s.code, s.name_en, s.name_ar, s.category_code, cat?.name_en, cat?.name_ar]
        .some((v) => v && String(v).toLowerCase().includes(q));
    });
  })();

  return (
    <div>
      <div className="row" style={{ marginBottom: 16 }}>
        <div className="seg">
          {tabs.map(([k, label]) => (
            <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{tr(label)}</button>
          ))}
        </div>
        <span className="muted">{tr('adminOnly')}</span>
      </div>

      {tab === 'users' && (
        <div className="panel glass" style={{ padding: '8px 6px' }}>
          <div className="row" style={{ padding: '10px 12px', gap: 8 }}>
            <input className="input" type="search" value={userQuery} placeholder={tr('searchUsers')}
              onChange={(e) => setUserQuery(e.target.value)} style={{ flex: 1 }} />
            <button className="btn sm ghost" title={tr('exportCsv')} disabled={!filteredUsers.length}
              onClick={() => downloadCsv(csvFilename('sbahc-users'), [
                [tr('personnelNumber'), tr('name'), tr('email'), tr('role'), tr('department'), tr('section')],
                ...filteredUsers.map((u) => [
                  u.personnel_number || '', lang === 'ar' ? u.name_ar : u.name_en, u.email,
                  tr(`role_${u.role}`), deptName(u.dept_code, lang), u.section_code ? sectionName(u.section_code, lang) : '',
                ]),
              ])}>⬇</button>
          </div>
          <table className="tbl">
            <thead><tr><th></th><th>{tr('personnelNumber')}</th><th>{tr('name')}</th><th>{tr('email')}</th><th>{tr('role')}</th><th>{tr('department')}</th><th>{tr('section')}</th><th></th></tr></thead>
            <tbody>
              {filteredUsers.length === 0 && (
                <tr><td colSpan={8} className="empty">{tr('noUsersFound')}</td></tr>
              )}
              {filteredUsers.map((u) => (
                <tr key={u.id} style={{ cursor: 'default' }}>
                  <td><Avatar id={u.id} sm /></td>
                  <td className="tnum">{u.personnel_number || '—'}</td>
                  <td><b>{lang === 'ar' ? u.name_ar : u.name_en}</b><div className="muted">{lang === 'ar' ? u.title_ar : u.title_en}</div></td>
                  <td className="muted">{u.email}</td>
                  <td><span className="badge st_new">{tr(`role_${u.role}`)}</span></td>
                  <td style={{ fontSize: 12.5 }}>{deptName(u.dept_code, lang)}</td>
                  <td style={{ fontSize: 12.5 }}>{u.section_code ? sectionName(u.section_code, lang) : '—'}</td>
                  <td>{user.role === 'admin' && (
                    <button className="btn sm ghost" onClick={() => setEditing(u)}>✎ {tr('edit')}</button>
                  )}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="hint" style={{ padding: '10px 12px' }}>🗂️ {tr('adSyncNote')}</div>
        </div>
      )}

      {editing && <EditUserModal target={editing} onClose={() => setEditing(null)} />}

      {tab === 'security' && (
        <div>
          <div className="grid2b" style={{ marginTop: 0 }}>
            <div className="panel glass" style={{ padding: '8px 6px' }}>
              {ROLE_ORDER.map((code) => (
                <div key={code} onClick={() => setSelectedRole(code)}
                  className="nav-item" style={{ cursor: 'pointer', margin: '4px 6px', ...(selectedRole === code ? { background: 'var(--glass-strong, rgba(255,255,255,0.12))' } : {}) }}>
                  <span style={{ flex: 1 }}>{tr(`role_${code}`)}</span>
                  {!roleHasUser(code) && <span className="muted" style={{ fontSize: 11 }}>{tr('noUserInRole')}</span>}
                </div>
              ))}
            </div>
            <div className="panel glass">
              <h3>{tr(`role_${selectedRole}`)}</h3>
              <div className="muted" style={{ marginBottom: 10, fontSize: 12.5 }}>{tr('roleCapabilities')}</div>
              <ul style={{ margin: 0, paddingInlineStart: 20, lineHeight: 1.7 }}>
                {(ROLE_CAPABILITIES[selectedRole]?.items || []).map((item, i) => (
                  <li key={i}>{lang === 'ar' ? item.ar : item.en}</li>
                ))}
              </ul>
              {!roleHasUser(selectedRole) && (
                <div className="hint" style={{ marginTop: 12 }}>ℹ️ {tr('noUserInRole')}</div>
              )}
            </div>
          </div>

          <div className="hint" style={{ margin: '14px 2px' }}>{tr('securityNote')}</div>

          <div className="panel glass" style={{ padding: '8px 6px' }}>
            <div className="row" style={{ padding: '10px 12px', gap: 8 }}>
              <input className="input" type="search" value={securityQuery} placeholder={tr('searchUsers')}
                onChange={(e) => setSecurityQuery(e.target.value)} style={{ flex: 1 }} />
              <button className="btn sm ghost" title={tr('exportCsv')} disabled={!filteredSecurityUsers.length}
                onClick={() => downloadCsv(csvFilename('sbahc-security'), [
                  [tr('name'), tr('role'), tr('department'), tr('section')],
                  ...filteredSecurityUsers.map((u) => [
                    lang === 'ar' ? u.name_ar : u.name_en, tr(`role_${u.role}`),
                    deptName(u.dept_code, lang), u.section_code ? sectionName(u.section_code, lang) : '',
                  ]),
                ])}>⬇</button>
            </div>
            <table className="tbl">
              <thead><tr><th></th><th>{tr('name')}</th><th>{tr('role')}</th><th>{tr('department')}</th><th>{tr('section')}</th><th></th></tr></thead>
              <tbody>
                {filteredSecurityUsers.length === 0 && (
                  <tr><td colSpan={6} className="empty">{tr('noUsersFound')}</td></tr>
                )}
                {filteredSecurityUsers.map((u) => (
                  <tr key={u.id} style={{ cursor: 'default' }}>
                    <td><Avatar id={u.id} sm /></td>
                    <td><b>{lang === 'ar' ? u.name_ar : u.name_en}</b></td>
                    <td><span className="badge st_new">{tr(`role_${u.role}`)}</span></td>
                    <td style={{ fontSize: 12.5 }}>{deptName(u.dept_code, lang)}</td>
                    <td style={{ fontSize: 12.5 }}>{u.section_code ? sectionName(u.section_code, lang) : '—'}</td>
                    <td><button className="btn sm ghost" onClick={() => setEditing(u)}>🔐 {tr('editAccess')}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'escalationTeam' && (
        <div className="panel glass" style={{ padding: '8px 6px' }}>
          <div className="row" style={{ padding: '10px 12px' }}>
            <div>
              <h3 style={{ margin: 0 }}>🔺 {tr('escalationTeamTitle')}</h3>
              <div className="muted" style={{ fontSize: 12.5, marginTop: 4 }}>{tr('escalationTeamDesc')}</div>
            </div>
            <span style={{ flex: 1 }} />
            <button className="btn sm ghost" title={tr('exportCsv')} disabled={!escalationTeam.length}
              onClick={() => downloadCsv(csvFilename('sbahc-escalation-team'), [
                [tr('name'), tr('email'), tr('department'), tr('role')],
                ...escalationTeam.map((m) => [
                  lang === 'ar' ? m.name_ar : m.name_en, m.email, deptName(m.dept_code, lang), tr(`role_${m.role}`),
                ]),
              ])}>⬇</button>
          </div>
          <table className="tbl">
            <thead><tr><th></th><th>{tr('name')}</th><th>{tr('email')}</th><th>{tr('department')}</th><th>{tr('role')}</th><th></th></tr></thead>
            <tbody>
              {escalationTeam.length === 0 && (
                <tr><td colSpan={6} className="empty">{tr('noEscalationTeamMembers')}</td></tr>
              )}
              {escalationTeam.map((m) => (
                <tr key={m.id} style={{ cursor: 'default' }}>
                  <td><Avatar id={m.id} sm /></td>
                  <td><b>{lang === 'ar' ? m.name_ar : m.name_en}</b></td>
                  <td className="muted">{m.email}</td>
                  <td style={{ fontSize: 12.5 }}>{deptName(m.dept_code, lang)}</td>
                  <td><span className="badge st_new">{tr(`role_${m.role}`)}</span></td>
                  <td>{user.role === 'admin' && (
                    <button className="btn sm ghost" onClick={() => removeEscalationTeamMember(m.id)}>✕ {tr('removeMember')}</button>
                  )}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {user.role === 'admin' && (
            <div className="row" style={{ padding: '10px 12px', gap: 8 }}>
              <div style={{ minWidth: 240 }}>
                <UserPicker value={escAddPick} onChange={setEscAddPick} allowEmpty />
              </div>
              <button className="btn sm primary" disabled={!escAddPick}
                onClick={() => { addEscalationTeamMember(escAddPick); setEscAddPick(null); }}>
                ＋ {tr('addMember')}
              </button>
            </div>
          )}
        </div>
      )}

      {tab === 'departments' && (
        <div>
          <div className="panel glass" style={{ padding: '8px 6px', marginBottom: 16 }}>
            <div className="row" style={{ padding: '10px 12px' }}>
              <b style={{ fontSize: 13.5 }}>{tr('departments')}</b>
              <span style={{ flex: 1 }} />
              <button className="btn sm ghost" title={tr('exportCsv')} disabled={!deptsRaw.length}
                onClick={() => downloadCsv(csvFilename('sbahc-departments'), [
                  [tr('code'), `${tr('name')} (EN)`, `${tr('name')} (AR)`, tr('active')],
                  ...deptsRaw.map((d) => [d.code, d.name_en, d.name_ar, d.active ? tr('yes') : tr('no')]),
                ])}>⬇</button>
              <button className="btn sm primary" onClick={() => setAddingDept(true)}>＋ {tr('addDepartment')}</button>
            </div>
            <table className="tbl">
              <thead><tr><th>{tr('code')}</th><th>{tr('name')} (EN)</th><th>{tr('name')} (AR)</th><th>{tr('active')}</th><th></th></tr></thead>
              <tbody>
                {deptsRaw.map((d) => (
                  <tr key={d.code} style={{ cursor: 'default', opacity: d.active ? 1 : 0.55 }}>
                    <td className="tnum">{d.code}</td>
                    <td>{d.name_en}</td>
                    <td style={{ direction: 'rtl', textAlign: lang === 'ar' ? 'start' : 'end' }}>{d.name_ar}</td>
                    <td>{d.active ? <span className="badge st_closed">{tr('yes')}</span> : <span className="badge sla-breach">{tr('no')}</span>}</td>
                    <td><button className="btn sm ghost" onClick={() => setEditingDept(d)}>✎ {tr('edit')}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="panel glass" style={{ padding: '8px 6px' }}>
            <div className="row" style={{ padding: '10px 12px' }}>
              <b style={{ fontSize: 13.5 }}>{tr('sections')}</b>
              <span style={{ flex: 1 }} />
              <button className="btn sm ghost" title={tr('exportCsv')} disabled={!sectionsRaw.length}
                onClick={() => downloadCsv(csvFilename('sbahc-sections'), [
                  [tr('code'), `${tr('name')} (EN)`, tr('department'), tr('active')],
                  ...sectionsRaw.map((s) => [s.code, s.name_en, deptName(s.dept_code, lang), s.active ? tr('yes') : tr('no')]),
                ])}>⬇</button>
              <button className="btn sm primary" onClick={() => setAddingSection(true)}>＋ {tr('addSection')}</button>
            </div>
            <table className="tbl">
              <thead><tr><th>{tr('code')}</th><th>{tr('name')} (EN)</th><th>{tr('department')}</th><th>{tr('active')}</th><th></th></tr></thead>
              <tbody>
                {sectionsRaw.map((s) => (
                  <tr key={s.code} style={{ cursor: 'default', opacity: s.active ? 1 : 0.55 }}>
                    <td className="tnum">{s.code}</td>
                    <td>{s.name_en}</td>
                    <td style={{ fontSize: 12.5 }}>{deptName(s.dept_code, lang)}</td>
                    <td>{s.active ? <span className="badge st_closed">{tr('yes')}</span> : <span className="badge sla-breach">{tr('no')}</span>}</td>
                    <td><button className="btn sm ghost" onClick={() => setEditingSection(s)}>✎ {tr('edit')}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {addingDept && <DepartmentModal onClose={() => setAddingDept(false)} />}
      {editingDept && <DepartmentModal target={editingDept} onClose={() => setEditingDept(null)} />}
      {addingSection && <SectionModal onClose={() => setAddingSection(false)} />}
      {editingSection && <SectionModal target={editingSection} onClose={() => setEditingSection(null)} />}

      {tab === 'catalog' && (
        <div className="wgrid">
          <div className="panel glass w-6" style={{ padding: '8px 6px' }}>
            <div className="row" style={{ padding: '10px 12px' }}>
              <b style={{ fontSize: 13.5 }}>{tr('category1')}</b>
              <span style={{ flex: 1 }} />
              <button className="btn sm ghost" title={tr('exportCsv')} disabled={!filteredCategories.length}
                onClick={() => downloadCsv(csvFilename('sbahc-categories'), [
                  [tr('code'), tr('name'), tr('section'), tr('active')],
                  ...filteredCategories.map((c) => [
                    c.code, lang === 'ar' ? c.name_ar : c.name_en, sectionName(c.section_code, lang), c.active ? tr('yes') : tr('no'),
                  ]),
                ])}>⬇</button>
              <button className="btn sm primary" onClick={() => setAddingCategory(true)}>＋ {tr('addCategory')}</button>
            </div>
            <div style={{ padding: '0 12px 10px' }}>
              <input className="input" type="search" value={categoryQuery} placeholder={tr('search')}
                onChange={(e) => setCategoryQuery(e.target.value)} />
            </div>
            <table className="tbl">
              <thead><tr><th>{tr('code')}</th><th>{tr('name')}</th><th>{tr('section')}</th><th>{tr('active')}</th><th></th></tr></thead>
              <tbody>
                {filteredCategories.length === 0 && (
                  <tr><td colSpan={5} className="empty">{tr('noData')}</td></tr>
                )}
                {filteredCategories.map((c) => (
                  <tr key={c.code}
                    style={{
                      cursor: 'pointer', opacity: c.active ? 1 : 0.55,
                      background: selectedCategoryCode === c.code ? 'var(--glass-strong, rgba(255,255,255,0.12))' : undefined,
                    }}
                    onClick={() => setSelectedCategoryCode((code) => (code === c.code ? null : c.code))}>
                    <td className="tnum">{c.code}</td>
                    <td>{c.icon} {lang === 'ar' ? c.name_ar : c.name_en}</td>
                    <td style={{ fontSize: 12.5 }}>{sectionName(c.section_code, lang)}</td>
                    <td>{c.active ? <span className="badge st_closed">{tr('yes')}</span> : <span className="badge sla-breach">{tr('no')}</span>}</td>
                    <td><button className="btn sm ghost" onClick={(e) => { e.stopPropagation(); setEditingCategory(c); }}>✎ {tr('edit')}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="panel glass w-6" style={{ padding: '8px 6px' }}>
            <div className="row" style={{ padding: '10px 12px' }}>
              <b style={{ fontSize: 13.5 }}>{tr('category2')}</b>
              <span style={{ flex: 1 }} />
              <button className="btn sm ghost" title={tr('exportCsv')} disabled={!filteredSubcategories.length}
                onClick={() => downloadCsv(csvFilename('sbahc-subcategories'), [
                  [tr('code'), tr('category1'), tr('name'), tr('requiresApproval'), tr('active')],
                  ...filteredSubcategories.map((s) => {
                    const cat = categoriesRaw.find((c) => c.code === s.category_code);
                    return [
                      s.code, cat ? (lang === 'ar' ? cat.name_ar : cat.name_en) : s.category_code,
                      lang === 'ar' ? s.name_ar : s.name_en,
                      s.requires_approval ? tr('yes') : tr('no'), s.active ? tr('yes') : tr('no'),
                    ];
                  }),
                ])}>⬇</button>
              <button className="btn sm primary" onClick={() => setAddingSubcategory(true)}>＋ {tr('addSubcategory')}</button>
            </div>
            {selectedCategoryCode && (
              <div className="row" style={{ padding: '0 12px 8px', gap: 8 }}>
                <span className="ktag">
                  {tr('category1')}: {(() => {
                    const c = categoriesRaw.find((x) => x.code === selectedCategoryCode);
                    return c ? (lang === 'ar' ? c.name_ar : c.name_en) : selectedCategoryCode;
                  })()}
                </span>
                <button className="btn sm ghost" onClick={() => setSelectedCategoryCode(null)}>✕ {tr('clearFilter')}</button>
              </div>
            )}
            <div style={{ padding: '0 12px 10px' }}>
              <input className="input" type="search" value={subcategoryQuery} placeholder={tr('search')}
                onChange={(e) => setSubcategoryQuery(e.target.value)} />
            </div>
            <table className="tbl">
              <thead><tr><th>{tr('code')}</th><th>{tr('category1')}</th><th>{tr('name')}</th><th>{tr('requiresApproval')}</th><th>{tr('active')}</th><th></th></tr></thead>
              <tbody>
                {filteredSubcategories.length === 0 && (
                  <tr><td colSpan={6} className="empty">{tr('noData')}</td></tr>
                )}
                {filteredSubcategories.map((s) => {
                  const cat = categoriesRaw.find((c) => c.code === s.category_code);
                  return (
                    <tr key={s.code} style={{ cursor: 'default', opacity: s.active ? 1 : 0.55 }}>
                      <td className="tnum">{s.code}</td>
                      <td style={{ fontSize: 12.5 }}>{cat ? (lang === 'ar' ? cat.name_ar : cat.name_en) : s.category_code}</td>
                      <td>{lang === 'ar' ? s.name_ar : s.name_en}</td>
                      <td>{s.requires_approval
                        ? <span className="badge st_pending_approval">{tr('yes')}</span>
                        : <span className="badge st_closed">{tr('no')}</span>}</td>
                      <td>{s.active ? <span className="badge st_closed">{tr('yes')}</span> : <span className="badge sla-breach">{tr('no')}</span>}</td>
                      <td><button className="btn sm ghost" onClick={() => setEditingSubcategory(s)}>✎ {tr('edit')}</button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {addingCategory && <CategoryModal sections={sectionsRaw.filter((s) => s.active)} onClose={() => setAddingCategory(false)} />}
      {editingCategory && <CategoryModal target={editingCategory} sections={sectionsRaw.filter((s) => s.active)} onClose={() => setEditingCategory(null)} />}
      {addingSubcategory && <SubcategoryModal categories={categoriesRaw.filter((c) => c.active)} onClose={() => setAddingSubcategory(false)} />}
      {editingSubcategory && <SubcategoryModal target={editingSubcategory} categories={categoriesRaw.filter((c) => c.active)} onClose={() => setEditingSubcategory(null)} />}

      {tab === 'sla' && (
        <div>
          <div className="hint" style={{ margin: '2px 2px 14px' }}>{tr('slaEditedNote')}</div>
          <div className="grid2b" style={{ marginTop: 0 }}>
            <div className="panel glass">
              <h3>{tr('priority')} = {tr('impact')} × {tr('urgency')}</h3>
              <table className="tbl matrix">
                <thead>
                  <tr><th></th><th>{tr('urgency')}: {tr('high')}</th><th>{tr('medium')}</th><th>{tr('low')}</th></tr>
                </thead>
                <tbody>
                  {[1, 2, 3].map((imp) => (
                    <tr key={imp} style={{ cursor: 'default' }}>
                      <th style={{ textAlign: 'start' }}>{tr('impact')}: {tr(['high', 'medium', 'low'][imp - 1])}</th>
                      {[1, 2, 3].map((urg) => {
                        const p = PRIORITY_MATRIX[`${imp}-${urg}`];
                        return (
                          <td key={urg}>
                            {user.role === 'admin' ? (
                              <select className="select cell-select" value={p}
                                onChange={(e) => updatePriorityMatrix(imp, urg, { priority: e.target.value })}>
                                {['P1', 'P2', 'P3', 'P4'].map((code) => <option key={code} value={code}>{code}</option>)}
                              </select>
                            ) : (
                              <span className={`cell badge ${p.toLowerCase()}`}>{p}</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="panel glass">
              <h3>{tr('slaMatrix')}</h3>
              <table className="tbl">
                <thead><tr><th>{tr('priority')}</th><th>{tr('response')}</th><th>{tr('resolution')}</th><th></th><th></th></tr></thead>
                <tbody>
                  {Object.entries(SLA).map(([p, s]) => (
                    <tr key={p} style={{ cursor: 'default' }}>
                      <td><span className={`badge ${p.toLowerCase()}`}>{p}</span></td>
                      <td><b>{s.response}{tr('hours')}</b></td>
                      <td><b>{s.resolution}{tr('hours')}</b></td>
                      <td className="muted">{s.clock === '24/7' ? tr('clock247') : tr('clockBusiness')}</td>
                      <td>{user.role === 'admin' && (
                        <button className="btn sm ghost" onClick={() => setEditingSla(p)}>✎ {tr('edit')}</button>
                      )}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="panel glass" style={{ marginTop: 16 }}>
            <h3>{tr('escalationLevels')}</h3>
            <div className="hint" style={{ margin: '2px 2px 10px' }}>{tr('escalationLevelsHint')}</div>
            <table className="tbl">
              <thead><tr><th>{tr('level')}</th><th>{tr('role')}</th><th>{tr('hoursBeforeNextLevel')}</th><th></th></tr></thead>
              <tbody>
                {[...escalationLevelsRaw].sort((a, b) => a.level - b.level).map((l) => (
                  <tr key={l.level} style={{ cursor: 'default' }}>
                    <td><span className="ktag">{l.level}</span></td>
                    <td><b>{tr(`role_${l.role}`)}</b></td>
                    <td className="muted">{l.hours_before_next_level == null ? tr('terminalLevel') : `${l.hours_before_next_level}${tr('hours')}`}</td>
                    <td>{user.role === 'admin' && (
                      <button className="btn sm ghost" onClick={() => setEditingEscalationLevel(l.level)}>✎ {tr('edit')}</button>
                    )}</td>
                  </tr>
                ))}
                {!escalationLevelsRaw.length && <tr><td colSpan={4} className="empty">{tr('noData')}</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'assets' && (
        <div>
          <div className="seg" style={{ marginBottom: 12 }}>
            <button className={assetSubTab === 'assets' ? 'on' : ''} onClick={() => setAssetSubTab('assets')}>{tr('assets')}</button>
            <button className={assetSubTab === 'cis' ? 'on' : ''} onClick={() => setAssetSubTab('cis')}>{tr('configurationItems')}</button>
            <button className={assetSubTab === 'kb' ? 'on' : ''} onClick={() => setAssetSubTab('kb')}>{tr('knowledgeBase')}</button>
          </div>

          {assetSubTab === 'assets' && (
            <div className="panel glass" style={{ padding: '8px 6px' }}>
              <div className="row" style={{ padding: '10px 12px' }}>
                <b style={{ fontSize: 13.5 }}>{tr('assets')}</b>
                <span style={{ flex: 1 }} />
                <button className="btn sm primary" onClick={() => setAddingAsset(true)}>＋ {tr('addAsset')}</button>
              </div>
              <table className="tbl">
                <thead><tr><th>{tr('assetTag')}</th><th>{tr('assetType')}</th><th>{tr('manufacturer')}</th><th>{tr('model')}</th><th>{tr('location')}</th><th>{tr('status')}</th><th></th></tr></thead>
                <tbody>
                  {assets.length === 0 && <tr><td colSpan={7} className="empty">{tr('noData')}</td></tr>}
                  {assets.map((a) => (
                    <tr key={a.id} style={{ cursor: 'default' }}>
                      <td className="tnum">{a.asset_tag}</td>
                      <td>{tr(`assetType_${a.type}`)}</td>
                      <td className="muted">{a.manufacturer || '—'}</td>
                      <td className="muted">{a.model || '—'}</td>
                      <td className="muted">{a.location || '—'}</td>
                      <td><span className="badge st_new">{tr(`assetStatus_${a.status}`)}</span></td>
                      <td><button className="btn sm ghost" onClick={() => setEditingAsset(a)}>✎ {tr('edit')}</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {assetSubTab === 'cis' && (
            <div className="panel glass" style={{ padding: '8px 6px' }}>
              <div className="row" style={{ padding: '10px 12px' }}>
                <b style={{ fontSize: 13.5 }}>{tr('configurationItems')}</b>
                <span style={{ flex: 1 }} />
                <button className="btn sm primary" onClick={() => setAddingCi(true)}>＋ {tr('addConfigurationItem')}</button>
              </div>
              <table className="tbl">
                <thead><tr><th>{tr('name')}</th><th>{tr('ciType')}</th><th>{tr('status')}</th><th></th></tr></thead>
                <tbody>
                  {configurationItems.length === 0 && <tr><td colSpan={4} className="empty">{tr('noData')}</td></tr>}
                  {configurationItems.map((c) => (
                    <tr key={c.id} style={{ cursor: 'default' }}>
                      <td><b>{c.name}</b></td>
                      <td>{tr(`ciType_${c.type}`)}</td>
                      <td><span className="badge st_new">{tr(`ciStatus_${c.status}`)}</span></td>
                      <td><button className="btn sm ghost" onClick={() => setEditingCi(c)}>✎ {tr('edit')}</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {assetSubTab === 'kb' && (
            <div className="panel glass" style={{ padding: '8px 6px' }}>
              <div className="row" style={{ padding: '10px 12px' }}>
                <b style={{ fontSize: 13.5 }}>{tr('knowledgeBase')}</b>
                <span style={{ flex: 1 }} />
                <button className="btn sm primary" onClick={() => setAddingArticle(true)}>＋ {tr('addArticle')}</button>
              </div>
              <table className="tbl">
                <thead><tr><th>{tr('name')}</th><th>{tr('subcategory')}</th><th>{tr('status')}</th><th></th></tr></thead>
                <tbody>
                  {assetsAllArticles.length === 0 && <tr><td colSpan={4} className="empty">{tr('noData')}</td></tr>}
                  {assetsAllArticles.map((a) => (
                    <tr key={a.id} style={{ cursor: 'default' }}>
                      <td><b>{lang === 'ar' ? a.title_ar : a.title_en}</b></td>
                      <td className="muted">{a.service_subcategory_code || '—'}</td>
                      <td><span className="badge st_new">{tr(`kbStatus_${a.status}`)}</span></td>
                      <td><button className="btn sm ghost" onClick={() => setEditingArticle(a)}>✎ {tr('edit')}</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {addingAsset && <AssetModal onClose={() => { setAddingAsset(false); }} />}
      {editingAsset && <AssetModal target={editingAsset} onClose={() => setEditingAsset(null)} />}
      {addingCi && <ConfigurationItemModal onClose={() => setAddingCi(false)} />}
      {editingCi && <ConfigurationItemModal target={editingCi} onClose={() => setEditingCi(null)} />}
      {addingArticle && (
        <KbArticleModal onClose={() => {
          setAddingArticle(false);
          listKbArticles({}).then((r) => setAssetsAllArticles(r.articles)).catch(() => {});
        }} />
      )}
      {editingArticle && (
        <KbArticleModal target={editingArticle} onClose={() => {
          setEditingArticle(null);
          listKbArticles({}).then((r) => setAssetsAllArticles(r.articles)).catch(() => {});
        }} />
      )}

      {tab === 'rota' && (
        <div className="grid2b" style={{ marginTop: 0 }}>
          <div className="panel glass" style={{ padding: '8px 6px' }}>
            <div className="row" style={{ padding: '10px 12px' }}>
              <b style={{ fontSize: 13.5 }}>{tr('dutyTypes')}</b>
              <span style={{ flex: 1 }} />
              <button className="btn sm primary" onClick={() => setAddingDutyType(true)}>＋ {tr('addDutyType')}</button>
            </div>
            <table className="tbl">
              <thead><tr><th>{tr('code')}</th><th>{tr('name')}</th><th></th><th></th></tr></thead>
              <tbody>
                {rotaDutyTypes.length === 0 && <tr><td colSpan={4} className="empty">{tr('noData')}</td></tr>}
                {rotaDutyTypes.map((d) => (
                  <tr key={d.id} style={{ cursor: 'default' }}>
                    <td className="tnum">{d.code}</td>
                    <td><b>{d.name_en}</b></td>
                    <td><span className="ktag" style={{ background: d.color || undefined }}>{d.name_en.slice(0, 3)}</span></td>
                    <td><button className="btn sm ghost" onClick={() => setEditingDutyType(d)}>✎ {tr('edit')}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="panel glass" style={{ padding: '8px 6px' }}>
            <div className="row" style={{ padding: '10px 12px' }}>
              <b style={{ fontSize: 13.5 }}>{tr('locations')}</b>
              <span style={{ flex: 1 }} />
              <button className="btn sm primary" onClick={() => setAddingRotaLocation(true)}>＋ {tr('addLocation')}</button>
            </div>
            <table className="tbl">
              <thead><tr><th>{tr('name')}</th><th>{tr('department')}</th><th></th></tr></thead>
              <tbody>
                {rotaLocations.length === 0 && <tr><td colSpan={3} className="empty">{tr('noData')}</td></tr>}
                {rotaLocations.map((l) => (
                  <tr key={l.id} style={{ cursor: 'default' }}>
                    <td><b>{l.name_en}</b></td>
                    <td className="muted">{l.dept_code ? deptName(l.dept_code, lang) : '—'}</td>
                    <td><button className="btn sm ghost" onClick={() => setEditingRotaLocation(l)}>✎ {tr('edit')}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="panel glass" style={{ padding: '8px 6px', gridColumn: '1 / -1' }}>
            <div className="row" style={{ padding: '10px 12px' }}>
              <b style={{ fontSize: 13.5 }}>{tr('rotaPatterns')}</b>
              <span style={{ flex: 1 }} />
              <button className="btn sm primary" onClick={() => setAddingPattern(true)}>＋ {tr('addPattern')}</button>
            </div>
            <table className="tbl">
              <thead><tr><th>{tr('patternName')}</th><th>{tr('department')}</th><th>{tr('cycleWeeks')}</th><th>{tr('active')}</th><th></th></tr></thead>
              <tbody>
                {rotaPatterns.length === 0 && <tr><td colSpan={5} className="empty">{tr('noData')}</td></tr>}
                {rotaPatterns.map((p) => (
                  <tr key={p.id} style={{ cursor: 'default' }}>
                    <td><b>{p.name_en}</b></td>
                    <td className="muted">{p.dept_code ? deptName(p.dept_code, lang) : '—'}</td>
                    <td>{p.cycle_weeks} {tr('week')}</td>
                    <td>{p.active ? tr('yes') : tr('no')}</td>
                    <td><button className="btn sm ghost" onClick={() => setEditingPattern(p)}>✎ {tr('edit')}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {addingDutyType && <DutyTypeModal onClose={() => setAddingDutyType(false)} />}
      {editingDutyType && <DutyTypeModal target={editingDutyType} onClose={() => setEditingDutyType(null)} />}
      {addingRotaLocation && <RotaLocationModal onClose={() => setAddingRotaLocation(false)} />}
      {editingRotaLocation && <RotaLocationModal target={editingRotaLocation} onClose={() => setEditingRotaLocation(null)} />}
      {addingPattern && <PatternModal onClose={() => setAddingPattern(false)} />}
      {editingPattern && <PatternModal target={editingPattern} onClose={() => setEditingPattern(null)} />}

      {editingSla && (
        <SlaModal priority={editingSla} current={SLA[editingSla]} onClose={() => setEditingSla(null)} />
      )}
      {editingEscalationLevel && (
        <EscalationLevelModal level={editingEscalationLevel}
          current={escalationLevelsRaw.find((l) => l.level === editingEscalationLevel)}
          onClose={() => setEditingEscalationLevel(null)} />
      )}
    </div>
  );
}
