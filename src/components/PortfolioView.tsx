import React, { useState } from 'react';
import { Plus, Target, Trash2 } from 'lucide-react';
import {
  BUCKET_META,
  Board,
  Card,
  Initiative,
  Member,
  PortfolioBucket,
} from '../types';

interface PortfolioViewProps {
  initiatives: Initiative[];
  boards: Board[];
  cards: Card[];
  members: Member[];
  targets: { run: number; grow: number; transform: number };
  executingWipLimit: number;
  onCreate: (input: Omit<Initiative, 'id' | 'code' | 'createdAt'>) => void;
  onUpdate: (id: string, patch: Partial<Initiative>) => void;
  onDelete: (id: string) => void;
  onSelectBoard: (boardId: string) => void;
}

const STAGES: { id: Initiative['status']; title: string; desc: string }[] = [
  { id: 'intake', title: 'Intake Estratégico', desc: 'Propuestas y oportunidades' },
  { id: 'evaluating', title: 'Evaluación / Sizing', desc: 'ROI, riesgo y alcance' },
  { id: 'ready', title: 'Aprobado (Ready)', desc: 'Esperando capacidad' },
  { id: 'executing', title: 'En Ejecución', desc: 'Consume capacidad FL1/FL2' },
  { id: 'realized', title: 'Valor Realizado', desc: 'Métrica validada' },
];

export const PortfolioView: React.FC<PortfolioViewProps> = ({
  initiatives,
  boards,
  cards,
  members,
  targets,
  executingWipLimit,
  onCreate,
  onUpdate,
  onDelete,
  onSelectBoard,
}) => {
  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState('');
  const [bucket, setBucket] = useState<PortfolioBucket>('grow');
  const [outcome, setOutcome] = useState('');
  const [quarter, setQuarter] = useState('Q2 2027');

  const memberMap = new Map(members.map((m) => [m.id, m]));
  const executing = initiatives.filter((i) => i.status === 'executing');
  const isOverWip = executing.length > executingWipLimit;

  const activeTotal = Math.max(1, initiatives.filter((i) => i.status !== 'realized').length);
  const actualPct = (b: PortfolioBucket) =>
    Math.round((initiatives.filter((i) => i.status !== 'realized' && i.bucket === b).length / activeTotal) * 100);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onCreate({
      title: title.trim(),
      description: '',
      bucket,
      status: 'intake',
      ownerId: members[0]?.id || null,
      targetQuarter: quarter,
      outcomeMetric: outcome.trim() || 'Por definir',
      linkedBoardIds: [],
    });
    setTitle('');
    setOutcome('');
    setShowAdd(false);
  };

  return (
    <div className="custom-scroll flex-1 overflow-y-auto p-5">
      <div className="mx-auto max-w-7xl space-y-5">
        {/* Capacity Allocation Bar (Run / Grow / Transform) */}
        <div
          className="rounded-2xl border p-5"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <Target className="h-5 w-5 text-indigo-400" />
                <h2 className="text-base font-semibold tracking-tight">
                  Asignación de Capacidad Estratégica (Run / Grow / Transform)
                </h2>
              </div>
              <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                Patrón ejecutivo de portafolio: evita que las urgencias operativas devoren la innovación.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold tabular-nums ${
                  isOverWip
                    ? 'border-red-500/50 bg-red-500/15 text-red-400'
                    : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-400'
                }`}
              >
                WIP Ejecutivo: {executing.length}/{executingWipLimit}
              </div>
              <button
                onClick={() => setShowAdd((v) => !v)}
                className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Plus className="h-3.5 w-3.5" /> Nueva iniciativa
              </button>
            </div>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {(['run', 'grow', 'transform'] as PortfolioBucket[]).map((b) => {
              const meta = BUCKET_META[b];
              const act = actualPct(b);
              const tgt = targets[b];
              return (
                <div
                  key={b}
                  className="rounded-xl border p-3.5"
                  style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-column-inner)' }}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold" style={{ color: meta.color }}>
                      {meta.label}
                    </span>
                    <span className="font-mono-id tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                      {act}% <span style={{ color: 'var(--text-muted)' }}>/ obj. {tgt}%</span>
                    </span>
                  </div>
                  <div className="mt-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    {meta.subtitle}
                  </div>
                  <div className="relative mt-2.5 h-2 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--border-subtle)' }}>
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${Math.min(100, act)}%`, backgroundColor: meta.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {showAdd && (
            <form onSubmit={handleSubmit} className="mt-4 grid gap-3 rounded-xl border p-3.5 md:grid-cols-4 animate-fade-in" style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-column-inner)' }}>
              <input
                autoFocus
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Nombre de la iniciativa estratégica…"
                className="rounded-lg border bg-transparent px-3 py-1.5 text-xs outline-none focus:border-indigo-500 md:col-span-2"
                style={{ borderColor: 'var(--border-subtle)' }}
              />
              <select
                value={bucket}
                onChange={(e) => setBucket(e.target.value as PortfolioBucket)}
                className="rounded-lg border px-2.5 py-1.5 text-xs outline-none"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
              >
                <option value="run">Run the Business</option>
                <option value="grow">Grow the Business</option>
                <option value="transform">Transform the Business</option>
              </select>
              <input
                type="text"
                value={outcome}
                onChange={(e) => setOutcome(e.target.value)}
                placeholder="Métrica objetivo (ej. +10% NPS)"
                className="rounded-lg border bg-transparent px-3 py-1.5 text-xs outline-none focus:border-indigo-500 md:col-span-2"
                style={{ borderColor: 'var(--border-subtle)' }}
              />
              <input
                type="text"
                value={quarter}
                onChange={(e) => setQuarter(e.target.value)}
                placeholder="Trimestre"
                className="rounded-lg border bg-transparent px-3 py-1.5 text-xs outline-none"
                style={{ borderColor: 'var(--border-subtle)' }}
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowAdd(false)} className="rounded-lg px-2.5 py-1.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                  Cancelar
                </button>
                <button type="submit" className="rounded-lg px-3 py-1.5 text-xs font-semibold text-white" style={{ backgroundColor: 'var(--accent)' }}>
                  Crear
                </button>
              </div>
            </form>
          )}
        </div>

        {/* FL3 Portfolio Kanban Columns */}
        <div className="custom-scroll overflow-x-auto pb-3">
          <div className="grid min-w-[1120px] grid-cols-5 gap-3">
          {STAGES.map((stage) => {
            const list = initiatives.filter((i) => i.status === stage.id);
            const isExecOver = stage.id === 'executing' && list.length > executingWipLimit;
            return (
              <div
                key={stage.id}
                className={`flex min-w-0 flex-col rounded-xl border p-3 ${isExecOver ? 'wip-exceeded-ring' : ''}`}
                style={{ backgroundColor: 'var(--bg-column)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <div className="text-[13px] font-semibold">{stage.title}</div>
                    <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>{stage.desc}</div>
                  </div>
                  <span className="rounded-md px-1.5 py-0.5 font-mono-id text-[11px] font-semibold" style={{ backgroundColor: 'var(--border-subtle)', color: isExecOver ? '#f87171' : 'var(--text-secondary)' }}>
                    {list.length}
                    {stage.id === 'executing' ? `/${executingWipLimit}` : ''}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {list.map((init) => {
                    const bm = BUCKET_META[init.bucket];
                    const linkedCards = cards.filter((c) => c.initiativeId === init.id);
                    const doneCards = linkedCards.filter((c) => Boolean(c.completedAt)).length;
                    const progress = linkedCards.length > 0 ? Math.round((doneCards / linkedCards.length) * 100) : 0;
                    const owner = init.ownerId ? memberMap.get(init.ownerId) : undefined;

                    return (
                      <div
                        key={init.id}
                        className="card-surface rounded-xl p-3"
                        style={{ borderLeftWidth: '4px', borderLeftColor: bm.color }}
                      >
                        <div className="mb-1 flex items-center justify-between">
                          <span className="font-mono-id text-[10px]" style={{ color: 'var(--text-muted)' }}>
                            {init.code} · {init.targetQuarter}
                          </span>
                          <button
                            onClick={() => onDelete(init.id)}
                            className="rounded p-0.5 opacity-40 hover:text-red-400 hover:opacity-100"
                            aria-label="Eliminar iniciativa"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                        <h4 className="text-[13px] font-semibold leading-snug">{init.title}</h4>
                        <div className="mt-1.5 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                          Objetivo: <strong>{init.outcomeMetric}</strong>
                        </div>

                        {linkedCards.length > 0 && (
                          <div className="mt-2.5">
                            <div className="mb-1 flex justify-between text-[10px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                              <span>Progreso FL1/FL2</span>
                              <span>{doneCards}/{linkedCards.length} ({progress}%)</span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--border-subtle)' }}>
                              <div className="h-full rounded-full" style={{ width: `${progress}%`, backgroundColor: bm.color }} />
                            </div>
                          </div>
                        )}

                        <div className="mt-2.5 flex flex-wrap gap-1">
                          {init.linkedBoardIds.map((bid) => {
                            const b = boards.find((x) => x.id === bid);
                            if (!b) return null;
                            return (
                              <button
                                key={bid}
                                onClick={() => onSelectBoard(bid)}
                                className="rounded px-1.5 py-0.5 text-[10px] font-medium hover:bg-indigo-500/20"
                                style={{ backgroundColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                              >
                                {b.prefix} →
                              </button>
                            );
                          })}
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-2">
                          <select
                            value={init.status}
                            onChange={(e) => onUpdate(init.id, { status: e.target.value as Initiative['status'] })}
                            className="rounded-md border px-1.5 py-1 text-[10px] outline-none"
                            style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-canvas)', color: 'var(--text-secondary)' }}
                          >
                            {STAGES.map((st) => (
                              <option key={st.id} value={st.id}>
                                {st.title}
                              </option>
                            ))}
                          </select>
                          {owner && (
                            <span
                              title={owner.name}
                              className="flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-bold text-white"
                              style={{ backgroundColor: owner.color }}
                            >
                              {owner.initials}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
          </div>
        </div>
      </div>
    </div>
  );
};
