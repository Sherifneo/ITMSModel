// Shared Recharts wrappers. Colors are read from the CSS custom properties at
// render time so charts follow the light/dark theme with the rest of the app
// (Recharts needs concrete color strings — it cannot resolve var(--x) in SVG
// attributes reliably across browsers).
import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer, BarChart, Bar, LineChart, Line, AreaChart, Area,
  PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, LabelList,
} from 'recharts';
import { useStore } from './store.jsx';

const TOKENS = ['--cat-1', '--cat-2', '--cat-3', '--cat-4', '--cat-5', '--ink', '--ink-2', '--ink-3', '--hairline', '--ok', '--warn', '--danger'];

// Resolve tokens against the document root; re-resolve whenever the theme flips.
export function useChartTheme() {
  const { theme } = useStore();
  const read = () => {
    const cs = getComputedStyle(document.documentElement);
    return Object.fromEntries(TOKENS.map((t) => [t, cs.getPropertyValue(t).trim()]));
  };
  const [tokens, setTokens] = useState(read);
  useEffect(() => { setTokens(read()); }, [theme]);
  const series = [tokens['--cat-1'], tokens['--cat-2'], tokens['--cat-3'], tokens['--cat-4'], tokens['--cat-5']];
  return {
    series,
    ink: tokens['--ink'], ink2: tokens['--ink-2'], ink3: tokens['--ink-3'],
    grid: tokens['--hairline'],
    ok: tokens['--ok'], warn: tokens['--warn'], danger: tokens['--danger'],
    // 2px surface gap between adjacent fills, per the mark spec.
    surface: theme === 'dark' ? '#1e2336' : '#ffffff',
  };
}

// Tooltip in app ink tokens — never the series color for text.
function TipContent({ active, payload, label, suffix = '' }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tooltip">
      {label != null && <div className="tt-label">{label}</div>}
      {payload.map((p) => (
        <div key={p.dataKey ?? p.name} className="tt-row">
          <span className="tt-sw" style={{ background: p.color || p.payload?.fill }} />
          <span>{p.name}: <b>{p.value}{suffix}</b></span>
        </div>
      ))}
    </div>
  );
}

const axis = (t) => ({ stroke: 'transparent', tick: { fill: t.ink3, fontSize: 11 }, tickLine: false, axisLine: false });

/* Magnitude across categories — horizontal bars, direct value labels. */
export function BarsH({ data, height = 260, suffix = '', color }) {
  const t = useChartTheme();
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 34, bottom: 4, left: 4 }}>
        <CartesianGrid horizontal={false} stroke={t.grid} />
        <XAxis type="number" {...axis(t)} />
        <YAxis type="category" dataKey="label" width={140} {...axis(t)} />
        <Tooltip cursor={{ fill: t.grid }} content={<TipContent suffix={suffix} />} />
        <Bar dataKey="value" name="value" fill={color || t.series[0]} radius={[0, 4, 4, 0]} maxBarSize={22}>
          <LabelList dataKey="value" position="right" fill={t.ink} fontSize={11} fontWeight={700}
            formatter={(v) => `${v}${suffix}`} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

/* Change over time — one or more series. Legend for ≥2 series. */
export function TrendLine({ data, series, height = 260, suffix = '' }) {
  const t = useChartTheme();
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 16, bottom: 4, left: 0 }}>
        <CartesianGrid vertical={false} stroke={t.grid} />
        <XAxis dataKey="label" {...axis(t)} />
        <YAxis {...axis(t)} />
        <Tooltip content={<TipContent suffix={suffix} />} />
        {series.length > 1 && <Legend wrapperStyle={{ fontSize: 11.5, color: t.ink2 }} iconType="circle" iconSize={8} />}
        {series.map((s, i) => (
          <Line key={s.key} type="monotone" dataKey={s.key} name={s.name}
            stroke={t.series[i % t.series.length]} strokeWidth={2} dot={{ r: 3 }}
            activeDot={{ r: 5, stroke: t.surface, strokeWidth: 2 }} />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}

/* Volume over time — single-series area. */
export function TrendArea({ data, dataKey = 'value', name, height = 240, suffix = '' }) {
  const t = useChartTheme();
  const id = `area-${dataKey}`;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 16, bottom: 4, left: 0 }}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={t.series[0]} stopOpacity={0.35} />
            <stop offset="100%" stopColor={t.series[0]} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke={t.grid} />
        <XAxis dataKey="label" {...axis(t)} />
        <YAxis {...axis(t)} />
        <Tooltip content={<TipContent suffix={suffix} />} />
        <Area type="monotone" dataKey={dataKey} name={name} stroke={t.series[0]} strokeWidth={2} fill={`url(#${id})`} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

/* Identity of a few slices. Legend always present; 2px surface gap between arcs. */
export function DonutChart({ data, height = 240, colors }) {
  const t = useChartTheme();
  const palette = colors || t.series;
  const total = data.reduce((s, d) => s + d.value, 0);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <PieChart>
        <Tooltip content={<TipContent />} />
        <Legend wrapperStyle={{ fontSize: 11.5, color: t.ink2 }} iconType="circle" iconSize={8} />
        <Pie data={data} dataKey="value" nameKey="label" innerRadius="58%" outerRadius="82%"
          paddingAngle={2} stroke={t.surface} strokeWidth={2}>
          {data.map((d, i) => <Cell key={d.label} fill={d.color || palette[i % palette.length]} />)}
          <LabelList dataKey="value" position="outside" fill={t.ink2} fontSize={11} />
        </Pie>
        <text x="50%" y="47%" textAnchor="middle" fill={t.ink} fontSize={26} fontWeight={800}>{total}</text>
      </PieChart>
    </ResponsiveContainer>
  );
}

/* Minimal inline trend line — no axes/grid/legend, for compact stat-card
   placement (e.g. a KPI tile). Deliberately bare; use TrendArea/TrendLine
   when axes and a tooltip earn their space. */
export function Sparkline({ data, dataKey = 'value', height = 40, color }) {
  const t = useChartTheme();
  const id = `spark-${dataKey}-${height}`;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 2, right: 2, bottom: 2, left: 2 }}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color || t.series[0]} stopOpacity={0.3} />
            <stop offset="100%" stopColor={color || t.series[0]} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <Area type="monotone" dataKey={dataKey} stroke={color || t.series[0]} strokeWidth={2}
          fill={`url(#${id})`} isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

/* Stacked composition over time (e.g. incidents vs requests). */
export function StackedBars({ data, series, height = 260 }) {
  const t = useChartTheme();
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 16, bottom: 4, left: 0 }}>
        <CartesianGrid vertical={false} stroke={t.grid} />
        <XAxis dataKey="label" {...axis(t)} />
        <YAxis {...axis(t)} />
        <Tooltip cursor={{ fill: t.grid }} content={<TipContent />} />
        {series.length > 1 && <Legend wrapperStyle={{ fontSize: 11.5, color: t.ink2 }} iconType="circle" iconSize={8} />}
        {series.map((s, i) => (
          <Bar key={s.key} dataKey={s.key} name={s.name} stackId="a"
            fill={t.series[i % t.series.length]} stroke={t.surface} strokeWidth={2}
            maxBarSize={38} radius={i === series.length - 1 ? [4, 4, 0, 0] : 0} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}
