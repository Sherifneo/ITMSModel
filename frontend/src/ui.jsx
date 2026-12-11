import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useStore } from './store.jsx';
import { userName } from './data.js';

export const CAT = ['var(--cat-1)', 'var(--cat-2)', 'var(--cat-3)', 'var(--cat-4)', 'var(--cat-5)'];

export function Avatar({ id, sm }) {
  const { lang, users } = useStore();
  const user = users?.find(u => u.id === id);
  const name = userName(id, 'en');
  
  if (user?.avatar_url) {
    const API = import.meta.env.VITE_API || 'http://localhost:3001';
    return (
      <div className={`avatar${sm ? ' sm' : ''}`} title={userName(id, lang)} style={{ background: 'transparent' }}>
        <img src={`${API}/users/avatars/${user.avatar_url}`} alt={name} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} />
      </div>
    );
  }

  const initials = name === '—' ? '?' : name.replace(/^(Dr\.|Eng\.)\s*/, '').split(' ').slice(0, 2).map((w) => w[0]).join('');
  const hues = ['#0a84ff', '#5e5ce6', '#1f9d4c', '#e85d00', '#9f44d3', '#c2255c', '#0e7c86', '#b25000'];
  const bg = hues[(id || 0) % hues.length];
  return <div className={`avatar${sm ? ' sm' : ''}`} title={userName(id, lang)} style={{ background: bg }}>{initials}</div>;
}

const P_LABEL = { P1: 'p_critical', P2: 'p_high', P3: 'p_medium', P4: 'p_low' };
export function PriorityBadge({ p }) {
  const { tr } = useStore();
  return <span className={`badge ${p.toLowerCase()}`}>{p} · {tr(P_LABEL[p])}</span>;
}

// Project priority (critical/high/medium/low) reuses the P1–P4 badge styles.
const PROJ_P = { critical: 'p1', high: 'p2', medium: 'p3', low: 'p4' };
export function ProjPriorityBadge({ p }) {
  const { tr } = useStore();
  return <span className={`badge ${PROJ_P[p] || 'p4'}`}>{tr(`p_${p}`)}</span>;
}

export function StatusBadge({ s }) {
  const { tr } = useStore();
  return <span className={`badge st_${s}`}>{tr(`st_${s}`)}</span>;
}

export function SlaBadge({ state }) {
  const { tr } = useStore();
  const map = {
    ok: ['sla-ok', 'onTrack', '●'], risk: ['sla-risk', 'atRisk', '◐'],
    breach: ['sla-breach', 'breached', '⚠'], escalated: ['sla-escalated', 'escalated', '🔺'],
  };
  const [cls, key, icon] = map[state];
  return <span className={`badge ${cls}`}>{icon} {tr(key)}</span>;
}

// Portaled to document.body: a modal opened from inside the ticket-detail
// drawer would otherwise be clipped, since the drawer's slide-in animation
// uses `transform`, which makes it the containing block for any
// position:fixed descendant (this modal's .overlay included).
export function Modal({ title, sub, onClose, children }) {
  return createPortal(
    <div className="overlay" onClick={onClose}>
      <div className="modal glass glass-strong" onClick={(e) => e.stopPropagation()}>
        {title && <h2>{title}</h2>}
        {sub && <div className="sub">{sub}</div>}
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function ProgressBar({ pct }) {
  return <div className="pbar"><div style={{ width: `${pct}%` }} /></div>;
}

/* ------------------------------ user picker ----------------------------- */
// The app's single user-selection control: task assignee, project manager,
// team members. Sourced from the live directory in the store.
export function UserPicker({ value, onChange, placeholder, allowEmpty = true, filter }) {
  const { tr, lang, users } = useStore();
  const list = (filter ? users.filter(filter) : users);
  return (
    <select className="select" value={value ?? ''}
      onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}>
      {allowEmpty && <option value="">{placeholder || tr('selectUser')}</option>}
      {list.map((u) => (
        <option key={u.id} value={u.id}>
          {lang === 'ar' ? u.name_ar : u.name_en}{u.section_code ? ` · ${u.section_code}` : ''}
        </option>
      ))}
    </select>
  );
}

// Multi-select variant used for team membership.
export function UserChipPicker({ selected, onToggle }) {
  const { lang, users } = useStore();
  return (
    <div className="chip-select">
      {users.map((u) => {
        const on = selected.includes(u.id);
        return (
          <button key={u.id} type="button" className={`chip-pick${on ? ' on' : ''}`}
            onClick={() => onToggle(u.id)}>
            {on ? '✓' : '+'} {lang === 'ar' ? u.name_ar : u.name_en}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------ theme toggle ---------------------------- */
export function ThemeToggle() {
  const { tr, theme, toggleTheme } = useStore();
  const dark = theme === 'dark';
  return (
    <button className="btn sm theme-toggle" onClick={toggleTheme}
      title={dark ? tr('lightMode') : tr('darkMode')}
      aria-label={dark ? tr('lightMode') : tr('darkMode')}>
      {dark ? '☀️' : '🌙'}
    </button>
  );
}

/* ---------------- charts (SVG, hoverable, direct-labeled) ---------------- */

// Donut: identity of few slices — legend + hover tooltip. Values in text ink.
export function Donut({ data, size = 168 }) {
  const [tip, setTip] = useState(null);
  const total = data.reduce((s, d) => s + d.value, 0) || 1;
  const R = size / 2, r = R - 17;
  let a0 = -Math.PI / 2;
  const arcs = data.map((d, i) => {
    const a1 = a0 + (d.value / total) * Math.PI * 2;
    const large = a1 - a0 > Math.PI ? 1 : 0;
    const p = [
      `M ${R + r * Math.cos(a0)} ${R + r * Math.sin(a0)}`,
      `A ${r} ${r} 0 ${large} 1 ${R + r * Math.cos(a1)} ${R + r * Math.sin(a1)}`,
    ].join(' ');
    const mid = (a0 + a1) / 2;
    a0 = a1;
    return { ...d, p, mid, i };
  });
  return (
    <div className="chart-wrap" style={{ display: 'flex', gap: 18, alignItems: 'center', flexWrap: 'wrap' }}>
      <svg width={size} height={size} role="img">
        {arcs.map((a) => (
          <path key={a.label} d={a.p} fill="none" stroke={CAT[a.i % CAT.length]} strokeWidth={tip === a.i ? 17 : 13}
            strokeLinecap="butt" style={{ transition: 'stroke-width .15s', cursor: 'pointer' }}
            onMouseEnter={() => setTip(a.i)} onMouseLeave={() => setTip(null)} />
        ))}
        <text x={R} y={R - 4} textAnchor="middle" fontSize="26" fontWeight="800" fill="var(--ink)">
          {tip == null ? total : data[tip].value}
        </text>
        <text x={R} y={R + 16} textAnchor="middle" fontSize="10.5" fill="var(--ink-3)">
          {tip == null ? '' : data[tip].label}
        </text>
      </svg>
      <div className="legend" style={{ flexDirection: 'column', gap: 7 }}>
        {data.map((d, i) => (
          <span key={d.label} onMouseEnter={() => setTip(i)} onMouseLeave={() => setTip(null)} style={{ cursor: 'pointer' }}>
            <span className="sw" style={{ background: CAT[i % CAT.length] }} />
            {d.label} · <b>{d.value}</b>
          </span>
        ))}
      </div>
    </div>
  );
}

// Horizontal bars: magnitude across categories — single hue, direct value labels.
export function Bars({ data }) {
  const [hov, setHov] = useState(null);
  const max = Math.max(...data.map((d) => d.value), 1);
  const W = 420, bh = 26, gap = 12, lw = 130;
  const H = data.length * (bh + gap);
  return (
    <svg width="100%" viewBox={`0 0 ${W} ${H}`} role="img" style={{ maxWidth: W }}>
      {data.map((d, i) => {
        const y = i * (bh + gap);
        const w = Math.max((d.value / max) * (W - lw - 40), 3);
        return (
          <g key={d.label} onMouseEnter={() => setHov(i)} onMouseLeave={() => setHov(null)} style={{ cursor: 'pointer' }}>
            <rect x={0} y={y} width={W} height={bh} fill={hov === i ? 'rgba(10,132,255,0.07)' : 'transparent'} rx={7} />
            <text x={lw - 10} y={y + bh / 2 + 4} textAnchor="end" fontSize="11.5" fill="var(--ink-2)">{d.label}</text>
            <rect x={lw} y={y + 4} width={w} height={bh - 8} rx={4} fill="var(--cat-1)" opacity={hov == null || hov === i ? 1 : 0.45} style={{ transition: 'opacity .15s' }} />
            <text x={lw + w + 8} y={y + bh / 2 + 4} fontSize="11.5" fontWeight="700" fill="var(--ink)">{d.value}</text>
          </g>
        );
      })}
    </svg>
  );
}

// Sparkline with area — change over time, single series (title names it, no legend).
export function Spark({ data, suffix = '%' }) {
  const [hov, setHov] = useState(null);
  const W = 420, H = 110, pad = 8;
  const min = Math.min(...data) - 4, max = Math.max(...data) + 2;
  const x = (i) => pad + (i / (data.length - 1)) * (W - pad * 2);
  const y = (v) => H - pad - ((v - min) / (max - min)) * (H - pad * 2);
  const line = data.map((v, i) => `${i ? 'L' : 'M'} ${x(i)} ${y(v)}`).join(' ');
  const area = `${line} L ${x(data.length - 1)} ${H - 2} L ${x(0)} ${H - 2} Z`;
  return (
    <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ maxWidth: W }} role="img"
      onMouseLeave={() => setHov(null)}
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        const px = ((e.clientX - r.left) / r.width) * W;
        setHov(Math.max(0, Math.min(data.length - 1, Math.round(((px - pad) / (W - pad * 2)) * (data.length - 1)))));
      }}>
      <defs>
        <linearGradient id="sparkfill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--cat-1)" stopOpacity="0.3" />
          <stop offset="100%" stopColor="var(--cat-1)" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#sparkfill)" />
      <path d={line} fill="none" stroke="var(--cat-1)" strokeWidth="2" strokeLinecap="round" />
      {hov != null && (
        <g>
          <line x1={x(hov)} x2={x(hov)} y1={pad} y2={H - pad} stroke="var(--ink-3)" strokeDasharray="3 3" />
          <circle cx={x(hov)} cy={y(data[hov])} r="5" fill="var(--cat-1)" stroke="#fff" strokeWidth="2" />
          <text x={x(hov)} y={y(data[hov]) - 12} textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--ink)">
            {data[hov]}{suffix}
          </text>
        </g>
      )}
      <circle cx={x(data.length - 1)} cy={y(data[data.length - 1])} r="4.5" fill="var(--cat-1)" stroke="#fff" strokeWidth="2" />
      <text x={x(data.length - 1) - 8} y={y(data[data.length - 1]) - 10} textAnchor="end" fontSize="12" fontWeight="800" fill="var(--ink)">
        {data[data.length - 1]}{suffix}
      </text>
    </svg>
  );
}
