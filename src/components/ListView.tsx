import React, { useMemo, useState } from 'react';
import { AlertOctagon, ArrowUpDown, Clock } from 'lucide-react';
import { Board, Card, Member, SERVICE_CLASS_META, SubColumnKey } from '../types';
import { formatDays, getCardAgeDays } from '../utils/metrics';

interface ListViewProps {
  board: Board;
  cards: Card[];
  members: Member[];
  sle85: number;
  onSelectCard: (card: Card) => void;
  onMoveCard: (cardId: string, colId: string, sub?: SubColumnKey) => void;
}

type SortKey = 'code' | 'title' | 'column' | 'class' | 'age' | 'due';

export const ListView: React.FC<ListViewProps> = ({
  board,
  cards,
  members,
  sle85,
  onSelectCard,
  onMoveCard,
}) => {
  const [sortKey, setSortKey] = useState<SortKey>('age');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const colMap = useMemo(() => new Map(board.columns.map((c, i) => [c.id, { col: c, idx: i }])), [board.columns]);
  const memberMap = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);

  const sorted = useMemo(() => {
    const arr = [...cards];
    arr.sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'code') cmp = a.code.localeCompare(b.code);
      if (sortKey === 'title') cmp = a.title.localeCompare(b.title);
      if (sortKey === 'column') cmp = (colMap.get(a.columnId)?.idx ?? 0) - (colMap.get(b.columnId)?.idx ?? 0);
      if (sortKey === 'class') cmp = SERVICE_CLASS_META[a.serviceClass].order - SERVICE_CLASS_META[b.serviceClass].order;
      if (sortKey === 'age') cmp = getCardAgeDays(a) - getCardAgeDays(b);
      if (sortKey === 'due') cmp = (a.dueDate || '9999-99-99').localeCompare(b.dueDate || '9999-99-99');
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return arr;
  }, [cards, sortKey, sortDir, colMap]);

  const toggleSort = (k: SortKey) => {
    if (sortKey === k) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(k);
      setSortDir(k === 'age' ? 'desc' : 'asc');
    }
  };

  const Th = ({ label, k, className = '' }: { label: string; k: SortKey; className?: string }) => (
    <th className={`px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide ${className}`} style={{ color: 'var(--text-muted)' }}>
      <button onClick={() => toggleSort(k)} className="inline-flex items-center gap-1 hover:text-indigo-400">
        {label}
        <ArrowUpDown className={`h-3 w-3 ${sortKey === k ? 'text-indigo-400' : 'opacity-40'}`} />
      </button>
    </th>
  );

  return (
    <div className="custom-scroll flex-1 overflow-auto p-4">
      <div
        className="overflow-hidden rounded-2xl border"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <table className="w-full border-collapse text-xs">
          <thead className="border-b" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-column-inner)' }}>
            <tr>
              <Th label="ID" k="code" className="w-24" />
              <Th label="Título" k="title" />
              <Th label="Etapa" k="column" className="w-44" />
              <Th label="Clase" k="class" className="w-28" />
              <th className="w-32 px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
                Responsable
              </th>
              <Th label="Edad" k="age" className="w-20" />
              <Th label="Fecha" k="due" className="w-28" />
            </tr>
          </thead>
          <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {sorted.map((card) => {
              const sc = SERVICE_CLASS_META[card.serviceClass];
              const m = card.assigneeId ? memberMap.get(card.assigneeId) : undefined;
              const age = getCardAgeDays(card);
              const isRisk = !card.completedAt && card.committedAt && sle85 > 0 && age >= sle85 * 0.85;
              return (
                <tr
                  key={card.id}
                  onClick={() => onSelectCard(card)}
                  className="cursor-pointer transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.03]"
                >
                  <td className="px-3 py-2.5 font-mono-id font-medium" style={{ color: 'var(--text-muted)' }}>
                    {card.code}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      {card.blocked && <AlertOctagon className="h-3.5 w-3.5 shrink-0 text-red-400" />}
                      <span className="font-medium" style={{ color: 'var(--text-primary)' }}>
                        {card.title}
                      </span>
                    </div>
                  </td>
                  <td className="px-3 py-2.5" onClick={(e) => e.stopPropagation()}>
                    <select
                      value={card.columnId}
                      onChange={(e) => onMoveCard(card.id, e.target.value, 'doing')}
                      className="w-full rounded-lg border px-2 py-1 text-xs outline-none focus:border-indigo-500"
                      style={{
                        borderColor: 'var(--border-subtle)',
                        backgroundColor: 'var(--bg-canvas)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      {board.columns.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-3 py-2.5">
                    <span
                      className="inline-flex rounded-md px-1.5 py-0.5 text-[10px] font-semibold"
                      style={{ backgroundColor: sc.badgeBg, color: sc.badgeText }}
                    >
                      {sc.short}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    {m ? (
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-bold text-white"
                          style={{ backgroundColor: m.color }}
                        >
                          {m.initials}
                        </span>
                        <span style={{ color: 'var(--text-secondary)' }}>{m.name.split(' ')[0]}</span>
                      </span>
                    ) : (
                      <span style={{ color: 'var(--text-muted)' }}>—</span>
                    )}
                  </td>
                  <td className={`px-3 py-2.5 font-mono-id tabular-nums ${isRisk ? 'font-semibold text-amber-400' : ''}`}>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3 opacity-60" />
                      {formatDays(age)}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 font-mono-id tabular-nums" style={{ color: 'var(--text-muted)' }}>
                    {card.dueDate || '—'}
                  </td>
                </tr>
              );
            })}
            {sorted.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
                  No hay tarjetas que coincidan con los filtros actuales.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
