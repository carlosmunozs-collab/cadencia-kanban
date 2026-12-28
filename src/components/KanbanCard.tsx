import React, { useState } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import {
  AlertOctagon,
  ArrowRightLeft,
  Calendar,
  CheckSquare,
  Clock,
  MessageSquare,
  MoreHorizontal,
} from 'lucide-react';
import { Card, Column, DensityMode, Member, SERVICE_CLASS_META } from '../types';
import { formatDays, getCardAgeDays } from '../utils/metrics';

interface KanbanCardProps {
  card: Card;
  member?: Member;
  density: DensityMode;
  sle85: number;
  columns: Column[];
  isSelected: boolean;
  isWalkHighlighted?: boolean;
  isDragOverlay?: boolean;
  onSelect: (card: Card) => void;
  onMoveTo: (cardId: string, colId: string, sub?: 'doing' | 'done') => void;
}

export const KanbanCard: React.FC<KanbanCardProps> = ({
  card,
  member,
  density,
  sle85,
  columns,
  isSelected,
  isWalkHighlighted,
  isDragOverlay,
  onSelect,
  onMoveTo,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);

  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: card.id,
    data: { card },
    disabled: isDragOverlay,
  });

  const scMeta = SERVICE_CLASS_META[card.serviceClass];
  const ageDays = getCardAgeDays(card);
  const isCompleted = Boolean(card.completedAt);
  const isAgingRisk = !isCompleted && card.committedAt && sle85 > 0 && ageDays >= sle85 * 0.85;
  const isAgingBreach = !isCompleted && card.committedAt && sle85 > 0 && ageDays > sle85;

  const doneSubtasks = card.subtasks.filter((s) => s.done).length;
  const hasSubtasks = card.subtasks.length > 0;
  const visibleTags = card.tags.slice(0, 2);
  const extraTagCount = Math.max(0, card.tags.length - 2);

  const isOverdue = Boolean(
    card.dueDate && !isCompleted && new Date(card.dueDate + 'T23:59:59').getTime() < Date.now()
  );

  const style: React.CSSProperties = {
    transform: isDragOverlay ? undefined : CSS.Translate.toString(transform),
    opacity: isDragging ? 0.35 : 1,
    borderLeftWidth: '4px',
    borderLeftColor: card.blocked ? '#ef4444' : scMeta.color,
    boxShadow: isWalkHighlighted
      ? '0 0 0 2px #f59e0b, 0 8px 24px -6px rgba(245,158,11,0.35)'
      : isSelected
      ? '0 0 0 2px var(--accent)'
      : undefined,
  };

  return (
    <article
      ref={isDragOverlay ? undefined : setNodeRef}
      style={style}
      {...(isDragOverlay ? {} : attributes)}
      {...(isDragOverlay ? {} : listeners)}
      onClick={() => onSelect(card)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(card);
        }
      }}
      role="button"
      tabIndex={0}
      aria-label={`${card.code}: ${card.title}. Clase ${scMeta.short}${card.blocked ? ', Bloqueada' : ''}${member ? `, asignada a ${member.name}` : ''}`}
      className={`card-surface group relative cursor-grab rounded-xl active:cursor-grabbing ${
        card.blocked ? 'card-blocked' : ''
      } ${density === 'compact' ? 'px-2.5 py-2' : 'px-3 py-2.5'} ${isDragOverlay ? 'rotate-[1.5deg] scale-[1.03]' : ''}`}
    >
      {/* Top row: Code + Class Pill + Accessible Move Menu */}
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="font-mono-id text-[10px] font-medium tracking-tight" style={{ color: 'var(--text-muted)' }}>
            {card.code}
          </span>
          {(card.serviceClass === 'expedite' || card.serviceClass === 'fixed_date' || card.serviceClass === 'intangible') && (
            <span
              className="rounded-md px-1.5 py-[1px] text-[10px] font-semibold leading-tight"
              style={{ backgroundColor: scMeta.badgeBg, color: scMeta.badgeText }}
            >
              {scMeta.short}
            </span>
          )}
          {card.blocked && (
            <span
              className="inline-flex items-center gap-0.5 rounded-md bg-red-500/15 px-1.5 py-[1px] text-[10px] font-semibold text-red-400"
              title={card.blockedReason || 'Bloqueada'}
            >
              <AlertOctagon className="h-2.5 w-2.5" />
              Bloq.
            </span>
          )}
        </div>

        {/* Accessible keyboard/click move menu alternative to Drag & Drop */}
        {!isDragOverlay && (
          <div className="relative" onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
            <button
              onClick={() => setMenuOpen((v) => !v)}
              aria-label={`Opciones de movimiento para ${card.code}`}
              className="flex h-5 w-5 items-center justify-center rounded opacity-0 transition-opacity hover:bg-black/10 group-hover:opacity-100 focus:opacity-100 dark:hover:bg-white/10"
              style={{ color: 'var(--text-muted)' }}
            >
              <MoreHorizontal className="h-3.5 w-3.5" />
            </button>

            {menuOpen && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
                <div
                  className="elevated-surface absolute right-0 top-6 z-40 w-48 rounded-xl p-1 text-xs animate-fade-in"
                >
                  <div className="flex items-center gap-1.5 px-2 py-1 text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
                    <ArrowRightLeft className="h-3 w-3" /> Mover a columna
                  </div>
                  {columns.map((col) => (
                    <button
                      key={col.id}
                      onClick={() => {
                        onMoveTo(card.id, col.id, col.splitDoingDone ? 'doing' : undefined);
                        setMenuOpen(false);
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-indigo-500/15"
                      style={{
                        color: col.id === card.columnId ? 'var(--accent-text)' : 'var(--text-primary)',
                        fontWeight: col.id === card.columnId ? 600 : 400,
                      }}
                    >
                      <span className="truncate">{col.title}</span>
                      {col.id === card.columnId && <span className="text-[10px]">●</span>}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Title (max 2 lines) */}
      <h3
        className={`line-clamp-2 font-medium leading-snug ${
          density === 'compact' ? 'text-[12px]' : 'text-[13px]'
        }`}
        style={{ color: 'var(--text-primary)' }}
      >
        {card.title}
      </h3>

      {/* Blocked reason preview */}
      {card.blocked && card.blockedReason && density === 'comfortable' && (
        <p className="mt-1.5 line-clamp-1 rounded-md bg-red-500/10 px-2 py-1 text-[11px] text-red-400">
          {card.blockedReason}
        </p>
      )}

      {/* Tags (max 2 visible + overflow) */}
      {card.tags.length > 0 && density === 'comfortable' && (
        <div className="mt-2 flex flex-wrap items-center gap-1">
          {visibleTags.map((tag) => (
            <span
              key={tag}
              className="rounded-md px-1.5 py-0.5 text-[10px] font-medium"
              style={{ backgroundColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            >
              #{tag}
            </span>
          ))}
          {extraTagCount > 0 && (
            <span
              className="rounded-md px-1.5 py-0.5 text-[10px] font-medium"
              style={{ backgroundColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
            >
              +{extraTagCount}
            </span>
          )}
        </div>
      )}

      {/* Footer metadata */}
      <div className={`flex items-center justify-between gap-2 ${density === 'compact' ? 'mt-1.5' : 'mt-2.5'}`}>
        <div className="flex flex-wrap items-center gap-2 text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
          {/* Aging indicator */}
          {card.committedAt && !isCompleted && (
            <span
              className={`inline-flex items-center gap-0.5 font-medium ${
                isAgingBreach ? 'text-red-400' : isAgingRisk ? 'text-amber-400' : ''
              }`}
              title={`Edad en curso: ${ageDays.toFixed(1)} días${sle85 > 0 ? ` (SLE p85: ${sle85.toFixed(1)}d)` : ''}`}
            >
              <Clock className="h-3 w-3" />
              {formatDays(ageDays)}
            </span>
          )}

          {/* Due date */}
          {card.dueDate && (
            <span
              className={`inline-flex items-center gap-0.5 ${isOverdue ? 'font-semibold text-red-400' : ''}`}
              title={`Fecha límite: ${card.dueDate}`}
            >
              <Calendar className="h-3 w-3" />
              {card.dueDate.slice(5)}
            </span>
          )}

          {/* Subtasks progress */}
          {hasSubtasks && (
            <span
              className={`inline-flex items-center gap-0.5 ${doneSubtasks === card.subtasks.length ? 'text-emerald-400' : ''}`}
              title={`Subtareas: ${doneSubtasks} de ${card.subtasks.length}`}
            >
              <CheckSquare className="h-3 w-3" />
              {doneSubtasks}/{card.subtasks.length}
            </span>
          )}

          {/* Comments count */}
          {card.comments.length > 0 && (
            <span className="inline-flex items-center gap-0.5">
              <MessageSquare className="h-3 w-3" />
              {card.comments.length}
            </span>
          )}
        </div>

        {/* Assignee avatar */}
        {member ? (
          <div
            title={`${member.name} · ${member.role}`}
            className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[9px] font-bold text-white ring-1 ring-black/10"
            style={{ backgroundColor: member.color }}
          >
            {member.initials}
          </div>
        ) : (
          <div className="h-5 w-5 shrink-0 rounded-full border border-dashed" style={{ borderColor: 'var(--border-strong)' }} title="Sin asignar" />
        )}
      </div>
    </article>
  );
};
