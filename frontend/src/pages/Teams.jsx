import React, { useState } from 'react';
import { useStore } from '../store.jsx';
import { Avatar, Modal, UserPicker, UserChipPicker } from '../ui.jsx';
import { DEPARTMENTS, deptName } from '../data.js';

const CAN_MANAGE = ['admin', 'dept_head', 'ict_manager', 'section_manager'];

function NewTeamModal({ onClose }) {
  const { tr, createTeam } = useStore();
  const [nameEn, setNameEn] = useState('');
  const [nameAr, setNameAr] = useState('');
  const [deptCode, setDeptCode] = useState('');
  const [memberIds, setMemberIds] = useState([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async () => {
    setBusy(true); setErr('');
    try {
      await createTeam({ nameEn: nameEn.trim(), nameAr: nameAr.trim(), deptCode: deptCode || null, memberIds });
      onClose();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  return (
    <Modal title={tr('newTeam')} onClose={onClose}>
      <div className="grid2b" style={{ marginTop: 0 }}>
        <div>
          <label className="fld">{tr('teamName')}</label>
          <input className="input" autoFocus value={nameEn} onChange={(e) => setNameEn(e.target.value)} />
        </div>
        <div>
          <label className="fld">{tr('teamNameAr')}</label>
          <input className="input" dir="rtl" value={nameAr} onChange={(e) => setNameAr(e.target.value)} />
        </div>
      </div>

      <label className="fld">{tr('department')}</label>
      <select className="select" value={deptCode} onChange={(e) => setDeptCode(e.target.value)}>
        <option value="">{tr('selectDepartment')}</option>
        {DEPARTMENTS.map((d) => <option key={d.code} value={d.code}>{d.code} — {d.en}</option>)}
      </select>

      <label className="fld">{tr('selectMembers')}</label>
      <UserChipPicker selected={memberIds}
        onToggle={(id) => setMemberIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))} />

      {err && <div className="hint" style={{ color: 'var(--danger)', marginTop: 10 }}>{err}</div>}
      <div className="modal-actions">
        <button className="btn" onClick={onClose}>{tr('cancel')}</button>
        <button className="btn primary" disabled={!nameEn.trim() || busy} onClick={submit}>
          {busy ? '…' : tr('save')}
        </button>
      </div>
    </Modal>
  );
}

function TeamCard({ team, canManage }) {
  const { tr, lang, addTeamMember, removeTeamMember } = useStore();
  const [adding, setAdding] = useState(false);
  const [pick, setPick] = useState(null);
  const [err, setErr] = useState('');

  const memberIds = team.members.map((m) => m.id);

  const add = async () => {
    if (!pick) return;
    setErr('');
    try { await addTeamMember(team.id, pick); setPick(null); setAdding(false); }
    catch (e) { setErr(e.message); }
  };
  const remove = async (userId) => {
    if (!window.confirm(tr('confirmRemoveMember'))) return;
    setErr('');
    try { await removeTeamMember(team.id, userId); } catch (e) { setErr(e.message); }
  };

  return (
    <div className="panel glass">
      <div className="row" style={{ flexWrap: 'wrap' }}>
        <h3 style={{ marginBottom: 0, flex: 1 }}>👥 {team.name[lang]}</h3>
        {team.dept && <span className="ktag">{deptName(team.dept, lang)}</span>}
      </div>
      <div className="muted" style={{ marginTop: 6 }}>
        {team.members.length} {tr('memberCount')} · {team.projectCount} {tr('projectCount')}
      </div>

      {team.members.length === 0 && <div className="empty" style={{ padding: '20px 0' }}>{tr('noMembers')}</div>}
      {team.members.map((m) => (
        <div key={m.id} className="member-row">
          <Avatar id={m.id} sm />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="m-name">{m.name[lang]}</div>
            <div className="m-role">{tr(`role_${m.role}`)}{m.roleInTeam ? ` · ${m.roleInTeam}` : ''}</div>
          </div>
          {canManage && (
            <button className="btn sm ghost" onClick={() => remove(m.id)}>{tr('removeMember')}</button>
          )}
        </div>
      ))}

      {err && <div className="hint" style={{ color: 'var(--danger)', marginTop: 8 }}>{err}</div>}

      {canManage && (adding ? (
        <div className="row" style={{ marginTop: 12, flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 180 }}>
            <UserPicker value={pick} onChange={setPick}
              filter={(u) => !memberIds.includes(u.id)} />
          </div>
          <button className="btn sm" onClick={() => { setAdding(false); setPick(null); }}>{tr('cancel')}</button>
          <button className="btn sm primary" disabled={!pick} onClick={add}>{tr('addMember')}</button>
        </div>
      ) : (
        <button className="btn sm ghost" style={{ marginTop: 12 }} onClick={() => setAdding(true)}>
          ＋ {tr('addMember')}
        </button>
      ))}
    </div>
  );
}

export default function Teams() {
  const { tr, user, teams } = useStore();
  const [creating, setCreating] = useState(false);
  const canManage = CAN_MANAGE.includes(user.role);

  return (
    <div>
      <div className="filters">
        <div className="section-title" style={{ margin: 0, flex: 1 }}>👥 {tr('teamsNav')}</div>
        {canManage && (
          <button className="btn primary" onClick={() => setCreating(true)}>＋ {tr('newTeam')}</button>
        )}
      </div>

      {!canManage && <div className="hint" style={{ marginBottom: 12 }}>🔒 {tr('teamsAdminOnly')}</div>}

      {teams.length === 0 ? (
        <div className="panel glass"><div className="empty">{tr('noTeams')}</div></div>
      ) : (
        <div className="team-grid">
          {teams.map((t) => <TeamCard key={t.id} team={t} canManage={canManage} />)}
        </div>
      )}

      {creating && <NewTeamModal onClose={() => setCreating(false)} />}
    </div>
  );
}
