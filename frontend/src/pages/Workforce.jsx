import React, { useEffect, useState } from 'react';
import { useStore } from '../store.jsx';
import { Modal } from '../ui.jsx';
import { downloadCsv, csvFilename } from '../csv.js';

const PAGE_SIZES = [25, 50, 100];

function EmployeeDetailModal({ employee, onClose }) {
  const { tr } = useStore();

  const row = (label, value) => (
    <div style={{ marginBottom: 10 }}>
      <div className="muted" style={{ fontSize: 11.5 }}>{label}</div>
      <div style={{ fontSize: 13.5 }}>{value ?? '—'}</div>
    </div>
  );

  return (
    <Modal title={employee.name_english} sub={employee.personnel_number} onClose={onClose}>
      <div className="grid2b" style={{ marginTop: 0 }}>
        <div>
          {row(tr('personnelNumber'), employee.personnel_number)}
          {row(tr('nameEnglish'), employee.name_english)}
          {row(tr('nameArabic'), <span dir="rtl">{employee.name_arabic}</span>)}
          {row(tr('gender'), employee.gender)}
          {row(tr('departmentCode'), employee.department_code)}
          {row(tr('departmentName'), employee.department_name)}
          {row(tr('costCenter'), employee.cost_center)}
        </div>
        <div>
          {row(tr('birthDate'), employee.birth_date)}
          {row(tr('education'), employee.education)}
          {row(tr('identificationType'), employee.identification_type)}
          {row(tr('identificationNumber'), employee.identification_number)}
          {row(tr('employeeGroup'), employee.employee_group)}
          {row(tr('emplGroup'), employee.empl_group)}
          {row(tr('calendarId'), employee.calendar_id)}
        </div>
      </div>

      <div className="modal-actions">
        <button className="btn" onClick={onClose}>{tr('cancel')}</button>
      </div>
    </Modal>
  );
}

export default function Workforce() {
  const { tr, listWorkforceEmployees, getWorkforceDepartmentCodes, refreshWorkforce } = useStore();
  const [q, setQ] = useState('');
  const [department, setDepartment] = useState('');
  const [status, setStatus] = useState('');
  const [deptCodes, setDeptCodes] = useState([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshMsg, setRefreshMsg] = useState('');

  useEffect(() => { getWorkforceDepartmentCodes().then((r) => setDeptCodes(r.codes)); }, []);

  const load = () => {
    setLoading(true);
    listWorkforceEmployees({ q, department, status, page, pageSize })
      .then((r) => { setRows(r.employees); setTotal(r.total); })
      .finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, [q, department, status, page, pageSize]);

  const doRefresh = async () => {
    setRefreshing(true); setRefreshMsg('');
    try {
      const r = await refreshWorkforce();
      setRefreshMsg(`${tr('workforceRefreshed')} (${r.rowCount})`);
      setPage(1);
      load();
      getWorkforceDepartmentCodes().then((r2) => setDeptCodes(r2.codes));
    } catch (e) {
      setRefreshMsg(e.message);
    } finally {
      setRefreshing(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div>
      <div className="row" style={{ marginBottom: 4, flexWrap: 'wrap' }}>
        <div>
          <h2 style={{ margin: 0 }}>{tr('workforceNav')}</h2>
          <div className="muted" style={{ fontSize: 12.5 }}>{tr('workforceSubtitle')}</div>
        </div>
        <span style={{ flex: 1 }} />
        <button className="btn sm ghost" title={tr('exportCsvPage')} disabled={!rows.length}
          onClick={() => downloadCsv(csvFilename('sbahc-workforce'), [
            [tr('personnelNumber'), tr('nameEnglish'), tr('nameArabic'), tr('gender'), tr('departmentCode'),
              tr('departmentName'), tr('costCenter'), tr('birthDate'), tr('education'), tr('identificationType'),
              tr('identificationNumber'), tr('employeeGroup'), tr('emplGroup'), tr('calendarId')],
            ...rows.map((e) => [
              e.personnel_number, e.name_english, e.name_arabic, e.gender || '', e.department_code || '',
              e.department_name || '', e.cost_center || '', e.birth_date || '', e.education || '',
              e.identification_type || '', e.identification_number || '', e.employee_group || '',
              e.empl_group || '', e.calendar_id || '',
            ]),
          ])}>⬇</button>
        <button className="btn sm" disabled={refreshing} onClick={doRefresh}>
          {refreshing ? `↻ ${tr('refreshingWorkforce')}` : `↻ ${tr('refreshWorkforce')}`}
        </button>
      </div>
      {refreshMsg && <div className="hint" style={{ marginBottom: 10 }}>{refreshMsg}</div>}

      <div className="panel glass" style={{ padding: '8px 6px', marginTop: 12 }}>
        <div className="row" style={{ padding: '10px 12px', flexWrap: 'wrap', gap: 8 }}>
          <input className="input" type="search" style={{ maxWidth: 280 }} value={q}
            placeholder={tr('searchUsers')} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
          <select className="select" style={{ maxWidth: 180 }} value={department}
            onChange={(e) => { setDepartment(e.target.value); setPage(1); }}>
            <option value="">{tr('allDepartments')}</option>
            {deptCodes.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select className="select" style={{ maxWidth: 180 }} value={status}
            onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">{tr('employeeGroup')}</option>
            <option value="Employee">Employee</option>
            <option value="Non-Employee">Non-Employee</option>
          </select>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table className="tbl">
            <thead>
              <tr>
                <th>{tr('personnelNumber')}</th>
                <th>{tr('nameEnglish')}</th>
                <th>{tr('nameArabic')}</th>
                <th>{tr('gender')}</th>
                <th>{tr('departmentCode')}</th>
                <th>{tr('departmentName')}</th>
                <th>{tr('costCenter')}</th>
                <th>{tr('birthDate')}</th>
                <th>{tr('education')}</th>
                <th>{tr('identificationType')}</th>
                <th>{tr('identificationNumber')}</th>
                <th>{tr('employeeGroup')}</th>
                <th>{tr('emplGroup')}</th>
                <th>{tr('calendarId')}</th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={14} className="empty">…</td></tr>}
              {!loading && rows.length === 0 && <tr><td colSpan={14} className="empty">{tr('noData')}</td></tr>}
              {!loading && rows.map((e) => (
                <tr key={e.id} style={{ cursor: 'pointer' }} onClick={() => setSelected(e)}>
                  <td className="tnum">{e.personnel_number}</td>
                  <td>{e.name_english}</td>
                  <td dir="rtl">{e.name_arabic}</td>
                  <td className="muted">{e.gender || '—'}</td>
                  <td className="muted">{e.department_code || '—'}</td>
                  <td className="muted">{e.department_name || '—'}</td>
                  <td className="muted">{e.cost_center || '—'}</td>
                  <td className="muted">{e.birth_date || '—'}</td>
                  <td className="muted">{e.education || '—'}</td>
                  <td className="muted">{e.identification_type || '—'}</td>
                  <td className="muted">{e.identification_number || '—'}</td>
                  <td className="muted">{e.employee_group || '—'}</td>
                  <td className="muted">{e.empl_group || '—'}</td>
                  <td className="muted">{e.calendar_id || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="row" style={{ padding: '10px 12px', gap: 8, flexWrap: 'wrap' }}>
          <span className="muted" style={{ fontSize: 12 }}>{total} {tr('workforceNav')}</span>
          <span style={{ flex: 1 }} />
          <select className="select sm" value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}>
            {PAGE_SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
          <button className="btn sm ghost" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>‹</button>
          <span className="muted" style={{ fontSize: 12 }}>{page} / {totalPages}</span>
          <button className="btn sm ghost" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>›</button>
        </div>
      </div>

      {selected && <EmployeeDetailModal employee={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}
