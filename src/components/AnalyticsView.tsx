import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  Clock,
  Dices,
  Gauge,
  RefreshCw,
  TrendingUp,
} from 'lucide-react';
import { Board, Card, SERVICE_CLASS_META } from '../types';
import {
  BoardFlowMetrics,
  formatDays,
  runMonteCarloHowMany,
  runMonteCarloWhen,
} from '../utils/metrics';

interface AnalyticsViewProps {
  board: Board;
  metrics: BoardFlowMetrics;
  cards: Card[];
  onSelectCard: (cardId: string) => void;
}

const CFD_COLORS = ['#334155', '#475569', '#6366f1', '#8b5cf6', '#f59e0b', '#10b981', '#06b6d4'];

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  board,
  metrics,
  onSelectCard,
}) => {
  const [mcMode, setMcMode] = useState<'when' | 'howMany'>('when');
  const [mcItems, setMcItems] = useState(12);
  const [mcDays, setMcDays] = useState(30);
  const [mcSeed, setMcSeed] = useState(0);

  const weeklyCounts = useMemo(
    () => metrics.weeklyThroughputSeries.map((w) => w.count),
    [metrics.weeklyThroughputSeries]
  );

  const mcWhen = useMemo(
    () => runMonteCarloWhen(weeklyCounts, Math.max(1, mcItems), 5000),
    [weeklyCounts, mcItems, mcSeed]
  );

  const mcHowMany = useMemo(
    () => runMonteCarloHowMany(weeklyCounts, Math.max(7, mcDays), 5000),
    [weeklyCounts, mcDays, mcSeed]
  );

  const activeCols = board.columns.filter((c) => c.stage === 'active');

  // WIP Aging Chart geometry
  const agingMaxY = Math.max(
    metrics.sle95 || 0,
    metrics.sle85 || 0,
    ...metrics.agingItems.map((i) => i.ageDays),
    5
  ) * 1.18;

  // Scatterplot geometry
  const scatterMaxY = Math.max(...metrics.scatterPoints.map((p) => p.cycleDays), metrics.sle95 || 0, 5) * 1.15;
  const scatterMinX = metrics.scatterPoints.length > 0 ? metrics.scatterPoints[0].completedAt : Date.now() - 30 * 86400000;
  const scatterMaxX = metrics.scatterPoints.length > 0 ? Math.max(scatterMinX + 86400000, metrics.scatterPoints[metrics.scatterPoints.length - 1].completedAt) : Date.now();

  // CFD geometry
  const cfdMaxY = Math.max(
    1,
    ...metrics.cfdSeries.map((p) => Object.values(p.counts).reduce((a, b) => a + b, 0))
  );

  const maxWeeklyTp = Math.max(1, ...weeklyCounts);

  return (
    <div className="custom-scroll flex-1 overflow-y-auto p-5">
      <div className="mx-auto max-w-7xl space-y-5">
        {/* Top KPI Cards */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {[
            {
              label: 'WIP Activo',
              value: `${metrics.wipCount}`,
              sub: metrics.blockedCount > 0 ? `${metrics.blockedCount} bloqueada(s)` : 'Sin bloqueos activos',
              icon: Activity,
              accent: '#6366f1',
              warn: metrics.blockedCount > 0,
            },
            {
              label: 'Throughput / sem',
              value: metrics.throughputPerWeek.toFixed(1),
              sub: `Media últimas 4 semanas (${metrics.completedCount} total)`,
              icon: TrendingUp,
              accent: '#10b981',
            },
            {
              label: 'SLE p85 (Cycle Time)',
              value: metrics.sle85 > 0 ? formatDays(metrics.sle85) : '—',
              sub: `p50: ${metrics.sle50 > 0 ? formatDays(metrics.sle50) : '—'} · p95: ${metrics.sle95 > 0 ? formatDays(metrics.sle95) : '—'}`,
              icon: Clock,
              accent: '#f59e0b',
            },
            {
              label: 'Lead Time p85',
              value: metrics.lead85 > 0 ? formatDays(metrics.lead85) : '—',
              sub: 'Desde solicitud hasta entrega',
              icon: Gauge,
              accent: '#0ea5e9',
            },
            {
              label: 'Eficiencia de Flujo',
              value: `${Math.round(metrics.flowEfficiency)}%`,
              sub: `Edad media WIP: ${formatDays(metrics.avgAgeActive)}`,
              icon: AlertOctagon,
              accent: metrics.flowEfficiency < 70 ? '#ef4444' : '#8b5cf6',
            },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="rounded-2xl border p-4"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
                  {kpi.label}
                </span>
                <kpi.icon className="h-4 w-4" style={{ color: kpi.accent }} />
              </div>
              <div className="mt-2 font-mono-id text-2xl font-bold tabular-nums tracking-tight">
                {kpi.value}
              </div>
              <div className={`mt-1 text-[11px] ${kpi.warn ? 'text-red-400 font-medium' : ''}`} style={!kpi.warn ? { color: 'var(--text-muted)' } : undefined}>
                {kpi.sub}
              </div>
            </div>
          ))}
        </div>

        {/* Row 2: WIP Aging Chart + Cycle Time Scatterplot */}
        <div className="grid gap-4 lg:grid-cols-2">
          {/* WIP Aging Chart */}
          <div
            className="rounded-2xl border p-4"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="mb-3 flex items-start justify-between">
              <div>
                <h3 className="text-sm font-semibold">WIP Aging (Envejecimiento en curso)</h3>
                <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Tarjetas activas comparadas con líneas SLE (50%, 85%, 95%). Clic para abrir.
                </p>
              </div>
              <div className="flex items-center gap-2 text-[10px] font-mono-id">
                <span className="text-emerald-400">— p50</span>
                <span className="text-amber-400">— p85</span>
                <span className="text-red-400">— p95</span>
              </div>
            </div>

            <svg viewBox="0 0 520 230" className="w-full h-56 overflow-visible">
              {/* Grid lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const y = 195 - t * 170;
                return (
                  <g key={t}>
                    <line x1="36" y1={y} x2="505" y2={y} stroke="currentColor" strokeOpacity="0.08" />
                    <text x="30" y={y + 3} textAnchor="end" fontSize="10" fill="currentColor" opacity="0.45">
                      {Math.round(t * agingMaxY)}d
                    </text>
                  </g>
                );
              })}

              {/* SLE Lines */}
              {[
                { val: metrics.sle50, color: '#10b981', label: 'p50' },
                { val: metrics.sle85, color: '#f59e0b', label: 'SLE p85' },
                { val: metrics.sle95, color: '#ef4444', label: 'p95' },
              ].map(
                (line) =>
                  line.val > 0 && (
                    <g key={line.label}>
                      <line
                        x1="36"
                        y1={195 - (line.val / agingMaxY) * 170}
                        x2="505"
                        y2={195 - (line.val / agingMaxY) * 170}
                        stroke={line.color}
                        strokeWidth="1.5"
                        strokeDasharray="4 4"
                      />
                    </g>
                  )
              )}

              {/* Column labels & Aging Dots */}
              {activeCols.map((col, ci) => {
                const segW = 469 / Math.max(1, activeCols.length);
                const cx = 36 + ci * segW + segW / 2;
                const items = metrics.agingItems.filter((i) => i.columnId === col.id);
                return (
                  <g key={col.id}>
                    <line x1={36 + ci * segW} y1="25" x2={36 + ci * segW} y2="195" stroke="currentColor" strokeOpacity="0.05" />
                    <text x={cx} y="214" textAnchor="middle" fontSize="10" fill="currentColor" opacity="0.65">
                      {col.title.slice(0, 18)}
                    </text>
                    {items.map((item, idx) => {
                      const jitter = (idx - (items.length - 1) / 2) * 30;
                      const y = 195 - (item.ageDays / agingMaxY) * 170;
                      const color = item.blocked ? '#ef4444' : SERVICE_CLASS_META[item.serviceClass].color;
                      return (
                        <g
                          key={item.id}
                          className="cursor-pointer"
                          onClick={() => onSelectCard(item.id)}
                        >
                          <title>{`${item.code}: ${item.title} (${formatDays(item.ageDays)}${item.blocked ? ' - BLOQUEADA' : ''})`}</title>
                          <circle cx={cx + jitter} cy={y} r="7" fill={color} fillOpacity="0.92" stroke="var(--bg-surface)" strokeWidth="2" />
                          <text
                            x={cx + jitter}
                            y={y - 11}
                            textAnchor="middle"
                            fontSize="9.5"
                            fontWeight="600"
                            fill="var(--text-primary)"
                            stroke="var(--bg-surface)"
                            strokeWidth="3.5"
                            paintOrder="stroke"
                          >
                            {item.code.split('-')[1]}
                          </text>
                        </g>
                      );
                    })}
                  </g>
                );
              })}

              {metrics.agingItems.length === 0 && (
                <text x="270" y="110" textAnchor="middle" fontSize="12" fill="currentColor" opacity="0.45">
                  No hay tarjetas activas en curso.
                </text>
              )}
            </svg>
          </div>

          {/* Cycle Time Scatterplot */}
          <div
            className="rounded-2xl border p-4"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="mb-3 flex items-start justify-between">
              <div>
                <h3 className="text-sm font-semibold">Cycle Time Scatterplot</h3>
                <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Histórico de tarjetas completadas para calibrar tu SLE real.
                </p>
              </div>
              <span className="rounded-md px-2 py-0.5 font-mono-id text-[10px]" style={{ backgroundColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                n = {metrics.scatterPoints.length}
              </span>
            </div>

            <svg viewBox="0 0 520 230" className="w-full h-56 overflow-visible">
              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const y = 195 - t * 170;
                return (
                  <g key={t}>
                    <line x1="36" y1={y} x2="505" y2={y} stroke="currentColor" strokeOpacity="0.08" />
                    <text x="30" y={y + 3} textAnchor="end" fontSize="10" fill="currentColor" opacity="0.45">
                      {Math.round(t * scatterMaxY)}d
                    </text>
                  </g>
                );
              })}

              {metrics.sle85 > 0 && (
                <g>
                  <line
                    x1="36"
                    y1={195 - (metrics.sle85 / scatterMaxY) * 170}
                    x2="505"
                    y2={195 - (metrics.sle85 / scatterMaxY) * 170}
                    stroke="#f59e0b"
                    strokeWidth="1.5"
                    strokeDasharray="5 4"
                  />
                  <text
                    x="500"
                    y={195 - (metrics.sle85 / scatterMaxY) * 170 - 5}
                    textAnchor="end"
                    fontSize="10"
                    fill="#f59e0b"
                  >
                    85% ≤ {formatDays(metrics.sle85)}
                  </text>
                </g>
              )}

              {metrics.scatterPoints.map((pt) => {
                const x = 40 + ((pt.completedAt - scatterMinX) / (scatterMaxX - scatterMinX)) * 460;
                const y = 195 - (pt.cycleDays / scatterMaxY) * 170;
                return (
                  <g key={pt.id} className="cursor-pointer" onClick={() => onSelectCard(pt.id)}>
                    <title>{`${pt.code}: ${pt.title} (${formatDays(pt.cycleDays)})`}</title>
                    <circle
                      cx={x}
                      cy={y}
                      r="5.5"
                      fill={SERVICE_CLASS_META[pt.serviceClass].color}
                      fillOpacity="0.85"
                    />
                  </g>
                );
              })}

              <text x="40" y="214" fontSize="10" fill="currentColor" opacity="0.5">
                {new Date(scatterMinX).toLocaleDateString('es-ES', { day: '2-digit', month: 'short' })}
              </text>
              <text x="500" y="214" textAnchor="end" fontSize="10" fill="currentColor" opacity="0.5">
                {new Date(scatterMaxX).toLocaleDateString('es-ES', { day: '2-digit', month: 'short' })}
              </text>

              {metrics.scatterPoints.length === 0 && (
                <text x="270" y="110" textAnchor="middle" fontSize="12" fill="currentColor" opacity="0.45">
                  Completa tarjetas para generar datos históricos.
                </text>
              )}
            </svg>
          </div>
        </div>

        {/* Row 3: Cumulative Flow Diagram + Weekly Throughput */}
        <div className="grid gap-4 lg:grid-cols-3">
          <div
            className="rounded-2xl border p-4 lg:col-span-2"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold">Cumulative Flow Diagram (CFD · últimos 21 días)</h3>
                <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Bandas más anchas = colas creciendo. Paralelas = flujo estable y predecible.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[10px]" style={{ color: 'var(--text-muted)' }}>
                {board.columns.map((c, i) => (
                  <span key={c.id} className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: CFD_COLORS[i % CFD_COLORS.length] }} />
                    {c.title}
                  </span>
                ))}
              </div>
            </div>

            <svg viewBox="0 0 640 200" className="w-full h-48">
              {[0, 0.5, 1].map((t) => {
                const y = 175 - t * 155;
                return (
                  <g key={t}>
                    <line x1="30" y1={y} x2="625" y2={y} stroke="currentColor" strokeOpacity="0.08" />
                    <text x="24" y={y + 3} textAnchor="end" fontSize="9" fill="currentColor" opacity="0.45">
                      {Math.round(t * cfdMaxY)}
                    </text>
                  </g>
                );
              })}

              {(() => {
                const colsRev = [...board.columns].reverse();
                const n = metrics.cfdSeries.length;
                return colsRev.map((col, revIdx) => {
                  const origIdx = board.columns.length - 1 - revIdx;
                  const topPts: string[] = [];
                  const botPts: string[] = [];
                  for (let i = 0; i < n; i++) {
                    const x = 32 + (i / Math.max(1, n - 1)) * 590;
                    let below = 0;
                    for (let k = board.columns.length - 1; k > origIdx; k--) {
                      below += metrics.cfdSeries[i].counts[board.columns[k].id] || 0;
                    }
                    const val = metrics.cfdSeries[i].counts[col.id] || 0;
                    const yBot = 175 - (below / cfdMaxY) * 155;
                    const yTop = 175 - ((below + val) / cfdMaxY) * 155;
                    topPts.push(`${x.toFixed(1)},${yTop.toFixed(1)}`);
                    botPts.unshift(`${x.toFixed(1)},${yBot.toFixed(1)}`);
                  }
                  const d = `M ${topPts.join(' L ')} L ${botPts.join(' L ')} Z`;
                  return (
                    <path
                      key={col.id}
                      d={d}
                      fill={CFD_COLORS[origIdx % CFD_COLORS.length]}
                      fillOpacity="0.72"
                      stroke={CFD_COLORS[origIdx % CFD_COLORS.length]}
                      strokeWidth="0.6"
                    />
                  );
                });
              })()}

              {metrics.cfdSeries.filter((_, i) => i % 4 === 0 || i === metrics.cfdSeries.length - 1).map((pt) => {
                const idx = metrics.cfdSeries.indexOf(pt);
                const x = 32 + (idx / Math.max(1, metrics.cfdSeries.length - 1)) * 590;
                return (
                  <text key={pt.dateLabel + idx} x={x} y="192" textAnchor="middle" fontSize="9" fill="currentColor" opacity="0.5">
                    {pt.dateLabel}
                  </text>
                );
              })}
            </svg>
          </div>

          {/* Weekly Throughput */}
          <div
            className="rounded-2xl border p-4"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <h3 className="text-sm font-semibold">Throughput Semanal</h3>
            <p className="mb-4 text-[11px]" style={{ color: 'var(--text-muted)' }}>
              Tarjetas entregadas por semana (base del simulador Monte Carlo).
            </p>
            <div className="flex h-40 items-end justify-between gap-2 px-1">
              {metrics.weeklyThroughputSeries.map((w) => (
                <div key={w.weekStart} className="flex flex-1 flex-col items-center gap-1.5">
                  <span className="font-mono-id text-[10px] font-semibold tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                    {w.count}
                  </span>
                  <div
                    className="w-full rounded-t-md transition-all"
                    style={{
                      height: `${Math.max(4, (w.count / maxWeeklyTp) * 112)}px`,
                      backgroundColor: w.count > 0 ? '#10b981' : 'var(--border-subtle)',
                    }}
                  />
                  <span className="text-[9px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                    {w.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Row 4: Interactive Monte Carlo Forecasting Simulator */}
        <div
          className="rounded-2xl border p-5"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'rgba(99, 102, 241, 0.3)',
          }}
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400">
                <Dices className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold tracking-tight">
                  Simulador de Pronóstico Monte Carlo (5.000 iteraciones)
                </h3>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Reemplaza estimaciones subjetivas por probabilidades reales usando el throughput histórico de este tablero.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div
                className="flex rounded-xl border p-0.5 text-xs"
                style={{ backgroundColor: 'var(--bg-sidebar)', borderColor: 'var(--border-subtle)' }}
              >
                <button
                  onClick={() => setMcMode('when')}
                  className="rounded-lg px-3 py-1.5 font-medium transition-all"
                  style={{
                    backgroundColor: mcMode === 'when' ? 'var(--bg-surface)' : 'transparent',
                    color: mcMode === 'when' ? 'var(--text-primary)' : 'var(--text-muted)',
                  }}
                >
                  ¿Cuándo estará?
                </button>
                <button
                  onClick={() => setMcMode('howMany')}
                  className="rounded-lg px-3 py-1.5 font-medium transition-all"
                  style={{
                    backgroundColor: mcMode === 'howMany' ? 'var(--bg-surface)' : 'transparent',
                    color: mcMode === 'howMany' ? 'var(--text-primary)' : 'var(--text-muted)',
                  }}
                >
                  ¿Cuántas caben?
                </button>
              </div>
              <button
                onClick={() => setMcSeed((s) => s + 1)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border transition-colors hover:bg-indigo-500/15"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                title="Re-ejecutar simulación"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="mt-5 grid gap-5 lg:grid-cols-3">
            <div className="space-y-4">
              {mcMode === 'when' ? (
                <div>
                  <label className="mb-1.5 flex items-center justify-between text-xs font-medium">
                    <span>Cantidad de tarjetas a entregar</span>
                    <span className="font-mono-id text-indigo-400">{mcItems} tarjetas</span>
                  </label>
                  <input
                    type="range"
                    min={1}
                    max={50}
                    value={mcItems}
                    onChange={(e) => setMcItems(Number(e.target.value))}
                    className="w-full accent-indigo-500"
                  />
                </div>
              ) : (
                <div>
                  <label className="mb-1.5 flex items-center justify-between text-xs font-medium">
                    <span>Horizonte de tiempo</span>
                    <span className="font-mono-id text-indigo-400">{mcDays} días</span>
                  </label>
                  <input
                    type="range"
                    min={7}
                    max={120}
                    step={7}
                    value={mcDays}
                    onChange={(e) => setMcDays(Number(e.target.value))}
                    className="w-full accent-indigo-500"
                  />
                </div>
              )}

              {/* Confidence cards */}
              <div className="grid grid-cols-3 gap-2">
                {mcMode === 'when' ? (
                  <>
                    <div className="rounded-xl border p-2.5 text-center" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-column-inner)' }}>
                      <div className="text-[10px] font-semibold text-slate-400">50% Confianza</div>
                      <div className="mt-1 font-mono-id text-sm font-bold">{mcWhen.p50Days}d</div>
                      <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>{mcWhen.p50Date}</div>
                    </div>
                    <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-2.5 text-center">
                      <div className="text-[10px] font-semibold text-amber-400">85% Confianza</div>
                      <div className="mt-1 font-mono-id text-sm font-bold text-amber-300">{mcWhen.p85Days}d</div>
                      <div className="text-[10px] text-amber-200/70">{mcWhen.p85Date}</div>
                    </div>
                    <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-2.5 text-center">
                      <div className="text-[10px] font-semibold text-emerald-400">95% Confianza</div>
                      <div className="mt-1 font-mono-id text-sm font-bold text-emerald-300">{mcWhen.p95Days}d</div>
                      <div className="text-[10px] text-emerald-200/70">{mcWhen.p95Date}</div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="rounded-xl border p-2.5 text-center" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-column-inner)' }}>
                      <div className="text-[10px] font-semibold text-slate-400">50% Confianza</div>
                      <div className="mt-1 font-mono-id text-lg font-bold">{mcHowMany.p50Items}</div>
                      <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>o más</div>
                    </div>
                    <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-2.5 text-center">
                      <div className="text-[10px] font-semibold text-amber-400">85% Confianza</div>
                      <div className="mt-1 font-mono-id text-lg font-bold text-amber-300">{mcHowMany.p85Items}</div>
                      <div className="text-[10px] text-amber-200/70">o más</div>
                    </div>
                    <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-2.5 text-center">
                      <div className="text-[10px] font-semibold text-emerald-400">95% Confianza</div>
                      <div className="mt-1 font-mono-id text-lg font-bold text-emerald-300">{mcHowMany.p95Items}</div>
                      <div className="text-[10px] text-emerald-200/70">o más</div>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Histogram */}
            <div className="lg:col-span-2 rounded-xl border p-4" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-column-inner)' }}>
              <div className="mb-2 text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                {mcMode === 'when'
                  ? 'Distribución de escenarios (semanas hasta completar)'
                  : 'Distribución de tarjetas completables en el horizonte elegido'}
              </div>
              {(() => {
                const buckets = mcMode === 'when' ? mcWhen.samples : mcHowMany.samples;
                const maxC = Math.max(1, ...buckets.map((b) => b.count));
                return (
                  <div className="flex h-32 items-end gap-1.5">
                    {buckets.slice(0, 18).map((b, i) => {
                      const label = mcMode === 'when' ? `${(b as { days: number }).days}d` : `${(b as { items: number }).items}`;
                      const isP85 = mcMode === 'when' && (b as { days: number }).days >= mcWhen.p85Days;
                      return (
                        <div key={i} className="flex flex-1 flex-col items-center gap-1" title={`${label}: ${b.count} simulaciones`}>
                          <div
                            className="w-full rounded-t transition-all"
                            style={{
                              height: `${Math.max(4, (b.count / maxC) * 100)}px`,
                              backgroundColor: isP85 ? '#10b981' : '#6366f1',
                              opacity: 0.85,
                            }}
                          />
                          <span className="font-mono-id text-[9px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                            {label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
