import React, { useCallback, useEffect, useState } from 'react';
import { useStore } from '../store.jsx';
import { BarsH, TrendLine, StackedBars, DonutChart, useChartTheme } from '../charts.jsx';
import { deptName, sectionName } from '../data.js';
import { downloadCsv, csvFilename } from '../csv.js';

const PERIODS = [[30, 'last30'], [90, 'last90'], [180, 'last180'], [365, 'last365']];
const P_LABEL = { P1: 'p_critical', P2: 'p_high', P3: 'p_medium', P4: 'p_low' };

function pct(n, d) { return d > 0 ? Math.round((n / d) * 100) : 0; }

function Kpi({ label, value, sub, glyph, accent }) {
  return (
    <div className={`kpi glass${accent ? ` accent-${accent}` : ''}`}>
      {glyph && <div className="kpi-glyph">{glyph}</div>}
      <div className="kpi-k">{label}</div>
      <div className="kpi-v">{value}</div>
      {sub && <div className="kpi-sub">{sub}</div>}
    </div>
  );
}

function Panel({ title, sub, span = 6, action, children }) {
  return (
    <div className={`panel glass w-${span}`}>
      <div className="panel-head">
        <h3>{title}</h3>
        {action && <><span style={{ flex: 1 }} />{action}</>}
      </div>
      {sub && <div className="panel-sub">{sub}</div>}
      {children}
    </div>
  );
}

// Every report below renders only what the API returned — no client-side
// invention, no placeholder series.
export default function Reports() {
  const { tr, lang, reports } = useStore();
  const t = useChartTheme();
  const [days, setDays] = useState(90);
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true); setErr('');
    try {
      const [sla, volume, portfolio, aging] = await Promise.all([
        reports.sla(days), reports.volume(days), reports.portfolio(), reports.delayAging(),
      ]);
      setData({ sla, volume, portfolio, aging });
    } catch (e) { setErr(e.message); } finally { setLoading(false); }
    // reports is rebuilt each render by the store; days is the real input.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days]);

  useEffect(() => { load(); }, [load]);

  if (loading && !data) return <div className="panel glass"><div className="empty">{tr('loading')}</div></div>;
  if (err) return <div className="panel glass"><div className="empty">⚠️ {tr('reportError')} — {err}</div></div>;
  if (!data) return null;

  const { sla, volume, portfolio, aging } = data;
  const s = sla.summary || {};
  const resolved = Number(s.resolved || 0);
  const met = Number(s.met || 0);
  const responded = Number(s.responded || 0);
  const complianceRate = pct(met, resolved);
  const responseRate = pct(Number(s.response_met || 0), responded);

  const slaTrend = (sla.trend || []).map((r) => ({
    label: r.period, rate: pct(Number(r.met), Number(r.total)),
  }));
  const slaByPriority = (sla.byPriority || []).map((r) => ({
    label: `${r.priority} · ${tr(P_LABEL[r.priority])}`,
    value: pct(Number(r.met), Number(r.total)),
  }));

  const byCategory = (volume.byCategory || []).map((r) => ({
    label: (lang === 'ar' ? r.name_ar : r.name_en) || r.code, value: Number(r.total),
  }));
  const bySection = (volume.bySection || []).map((r) => ({
    label: (lang === 'ar' ? r.name_ar : r.name_en) || sectionName(r.code, lang), value: Number(r.total),
  }));
  const overTime = (volume.overTime || []).map((r) => ({
    label: r.period, incidents: Number(r.incidents), requests: Number(r.requests),
  }));

  const healthColors = { green: t.ok, amber: t.warn, red: t.danger, grey: t.ink3 };
  const healthData = Object.entries(portfolio.byHealth || {})
    .filter(([, v]) => v > 0)
    .map(([k, v]) => ({ label: tr(`h_${k}`), value: v, color: healthColors[k] }));

  const byDept = (portfolio.byDept || [])
    .map((d) => ({ label: deptName(d.dept_code, lang), value: d.total, delayed: d.delayed, avg: d.avg_completion }))
    .sort((a, b) => b.value - a.value).slice(0, 8);

  const agingData = (aging.buckets || []).map((b) => ({ label: b.label, value: Number(b.value) }));

  return (
    <div>
      <div className="filters">
        <div className="section-title" style={{ margin: 0, flex: 1 }}>📊 {tr('reports')}</div>
        <select className="select" value={days} onChange={(e) => setDays(Number(e.target.value))}>
          {PERIODS.map(([d, k]) => <option key={d} value={d}>{tr(k)}</option>)}
        </select>
      </div>
      <div className="hint" style={{ marginBottom: 14 }}>{tr('reportsSubtitle')}</div>

      <div className="cards">
        <Kpi label={tr('complianceRate')} value={`${complianceRate}%`} glyph="⏱️"
          sub={`${met} / ${resolved} ${tr('metCount').toLowerCase()}`}
          accent={complianceRate >= 90 ? 'ok' : complianceRate >= 75 ? 'warn' : 'danger'} />
        <Kpi label={tr('responseRate')} value={`${responseRate}%`} glyph="💬"
          sub={`${responded} ${tr('tickets').toLowerCase()}`} />
        <Kpi label={tr('breachedCount')} value={Number(s.breached || 0)} glyph="⚠️"
          sub={`${Number(s.open_breached || 0)} ${tr('openBreached').toLowerCase()}`}
          accent={Number(s.breached || 0) > 0 ? 'danger' : undefined} />
        <Kpi label={tr('ticketsCreated')} value={Number(s.total || 0)} glyph="🎫" sub={tr(PERIODS.find(([d]) => d === days)[1])} />
      </div>

      <div className="wgrid">
        <Panel span={8} title={`⏱️ ${tr('reportSla')}`} sub={tr('complianceRate')}>
          {slaTrend.length === 0 ? <div className="empty">{tr('noData')}</div>
            : <TrendLine data={slaTrend} suffix="%" series={[{ key: 'rate', name: tr('complianceRate') }]} />}
        </Panel>
        <Panel span={4} title={`🎯 ${tr('priority')}`} sub={tr('complianceRate')}>
          {slaByPriority.length === 0 ? <div className="empty">{tr('noData')}</div>
            : <BarsH data={slaByPriority} suffix="%" height={230} />}
        </Panel>

        <Panel span={6} title={`🗂️ ${tr('reportVolume')}`} sub={tr('category')}>
          {byCategory.length === 0 ? <div className="empty">{tr('noData')}</div> : <BarsH data={byCategory} />}
        </Panel>
        <Panel span={6} title={`🏢 ${tr('section')}`} sub={tr('ticketsCreated')}>
          {bySection.length === 0 ? <div className="empty">{tr('noData')}</div> : <BarsH data={bySection} />}
        </Panel>

        <Panel span={8} title={`📈 ${tr('ticketsCreated')}`} sub={`${tr('incidents')} / ${tr('requests')}`}>
          {overTime.length === 0 ? <div className="empty">{tr('noData')}</div>
            : <StackedBars data={overTime} series={[
              { key: 'incidents', name: tr('incidents') },
              { key: 'requests', name: tr('requests') },
            ]} />}
        </Panel>
        <Panel span={4} title={`📋 ${tr('reportPortfolio')}`} sub={`${portfolio.total} ${tr('projects').toLowerCase()}`}>
          {healthData.length === 0 ? <div className="empty">{tr('noData')}</div> : <DonutChart data={healthData} />}
        </Panel>

        <Panel span={6} title={`🏗️ ${tr('byDepartment')}`} sub={tr('reportPortfolio')}
          action={byDept.length > 0 && (
            <button className="btn sm ghost" title={tr('exportCsv')}
              onClick={() => downloadCsv(csvFilename('sbahc-report-by-department'), [
                [tr('department'), tr('totalProjects'), tr('delayedCount'), tr('avgCompletion')],
                ...byDept.map((d) => [d.label, d.value, d.delayed, d.avg]),
              ])}>⬇</button>
          )}>
          {byDept.length === 0 ? <div className="empty">{tr('noData')}</div> : (
            <table className="tbl">
              <thead>
                <tr>
                  <th>{tr('department')}</th><th>{tr('totalProjects')}</th>
                  <th>{tr('delayedCount')}</th><th>{tr('avgCompletion')}</th>
                </tr>
              </thead>
              <tbody>
                {byDept.map((d) => (
                  <tr key={d.label} style={{ cursor: 'default' }}>
                    <td style={{ fontWeight: 600 }}>{d.label}</td>
                    <td>{d.value}</td>
                    <td>{d.delayed > 0 ? <span className="badge h_amber">{d.delayed}</span> : '—'}</td>
                    <td>{d.avg}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Panel>
        <Panel span={6} title={`⏰ ${tr('reportDelayAging')}`} sub={tr('delayAging')}>
          {agingData.every((b) => b.value === 0) ? <div className="empty">{tr('noData')}</div>
            : <BarsH data={agingData} color={t.warn} />}
          {portfolio.overdueTasks > 0 && (
            <div className="hint" style={{ marginTop: 10 }}>
              ⚠️ {portfolio.overdueTasks} {tr('overdueTasksNote')}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
