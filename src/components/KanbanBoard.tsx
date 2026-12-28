import React, { useMemo, useState } from 'react';
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  AlertTriangle,
  Flag,
  Info,
  Plus,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  Board,
  Card,
  Column,
  DensityMode,
  Member,
  SERVICE_CLASS_META,
  ServiceClass,
  SubColumnKey,
  SwimlaneMode,
} from '../types';
import { KanbanCard } from './KanbanCard';
import { parseQuickInput } from '../utils/quickParse';

interface DropZoneProps {
  id: string;
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}

const DropZone: React.FC<DropZoneProps> = ({ id, children, className, style }) => {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div
      ref={setNodeRef}
      style={{
        ...style,
        outline: isOver ? '2px dashed var(--accent)' : undefined,
        outlineOffset: isOver ? '-2px' : undefined,
        backgroundColor: isOver ? 'var(--accent-soft)' : style?.backgroundColor,
      }}
      className={className}
    >
      {children}
    </div>
  );
};

interface KanbanBoardProps {
  board: Board;
  cards: Card[]; // already filtered
  allBoardCards: Card[]; // unfiltered for accurate WIP count
  members: Member[];
  density: DensityMode;
  swimlane: SwimlaneMode;
  sle85: number;
  selectedCardId: string | null;
  walkColumnId: string | null;
  onSelectCard: (card: Card) => void;
  onMoveCard: (cardId: string, colId: string, sub?: SubColumnKey) => void;
  onCreateCard: (input: {
    boardId: string;
    columnId: string;
    subColumn?: SubColumnKey;
    title: string;
    serviceClass?: ServiceClass;
    assigneeId?: string | null;
    tags?: string[];
    dueDate?: string | null;
  }) => void;
}

interface LaneDef {
  id: string;
  title: string;
  subtitle?: string;
  accent?: string;
  filter: (c: Card) => boolean;
  defaultPatch?: Partial<Card>;
}

function encodeDropId(colId: string, sub: SubColumnKey, laneId: string) {
  return `${colId}::${sub}::${laneId}`;
}

function decodeDropId(id: string): { colId: string; sub: SubColumnKey; laneId: string } | null {
  const parts = id.split('::');
  if (parts.length !== 3) return null;
  return { colId: parts[0], sub: parts[1] as SubColumnKey, laneId: parts[2] };
}

export const KanbanBoard: React.FC<KanbanBoardProps> = ({
  board,
  cards,
  allBoardCards,
  members,
  density,
  swimlane,
  sle85,
  selectedCardId,
  walkColumnId,
  onSelectCard,
  onMoveCard,
  onCreateCard,
}) => {
  const [activeCard, setActiveCard] = useState<Card | null>(null);
  const [policyOpenColId, setPolicyOpenColId] = useState<string | null>(null);
  const [quickAddKey, setQuickAddKey] = useState<string | null>(null); // `${colId}::${laneId}`
  const [quickAddText, setQuickAddText] = useState('');

  // Auto-scroll highlighted Daily Walk column smoothly into view
  React.useEffect(() => {
    if (!walkColumnId) return;
    const el = document.querySelector(`[data-col-header-id="${walkColumnId}"]`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [walkColumnId]);

  const memberMap = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor)
  );

  // Build swimlane definitions
  const lanes: LaneDef[] = useMemo(() => {
    if (swimlane === 'none') {
      return [{ id: 'all', title: '', filter: () => true }];
    }
    if (swimlane === 'service_class') {
      return (Object.keys(SERVICE_CLASS_META) as ServiceClass[]).map((sc) => ({
        id: `sc-${sc}`,
        title: SERVICE_CLASS_META[sc].label,
        subtitle: SERVICE_CLASS_META[sc].rule,
        accent: SERVICE_CLASS_META[sc].color,
        filter: (c) => c.serviceClass === sc,
        defaultPatch: { serviceClass: sc },
      }));
    }
    if (swimlane === 'assignee') {
      const mLanes: LaneDef[] = members.map((m) => ({
        id: `as-${m.id}`,
        title: m.name,
        subtitle: m.role,
        accent: m.color,
        filter: (c) => c.assigneeId === m.id,
        defaultPatch: { assigneeId: m.id },
      }));
      mLanes.push({
        id: 'as-none',
        title: 'Sin asignar',
        subtitle: 'Tarjetas pendientes de dueño',
        accent: '#64748b',
        filter: (c) => !c.assigneeId,
      });
      return mLanes;
    }
    // Tag swimlane (first tag)
    const uniqueTags = Array.from(new Set(cards.map((c) => c.tags[0]).filter(Boolean))).sort();
    const tLanes: LaneDef[] = uniqueTags.map((tag) => ({
      id: `tag-${tag}`,
      title: `#${tag}`,
      accent: '#6366f1',
      filter: (c) => c.tags[0] === tag,
      defaultPatch: { tags: [tag] },
    }));
    tLanes.push({
      id: 'tag-none',
      title: 'Sin etiqueta',
      accent: '#64748b',
      filter: (c) => c.tags.length === 0,
    });
    return tLanes;
  }, [swimlane, members, cards]);

  // Column WIP counts from UNFILTERED cards so WIP truth is always accurate
  const colWipCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const col of board.columns) map.set(col.id, 0);
    for (const c of allBoardCards) {
      map.set(c.columnId, (map.get(c.columnId) || 0) + 1);
    }
    return map;
  }, [board.columns, allBoardCards]);

  const handleDragStart = (event: DragStartEvent) => {
    const card = event.active.data.current?.card as Card | undefined;
    if (card) setActiveCard(card);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveCard(null);
    const { active, over } = event;
    if (!over) return;
    const decoded = decodeDropId(String(over.id));
    if (!decoded) return;
    const cardId = String(active.id);
    const card = allBoardCards.find((c) => c.id === cardId);
    if (!card) return;
    if (card.columnId === decoded.colId && card.subColumn === decoded.sub) return;
    onMoveCard(cardId, decoded.colId, decoded.sub);
  };

  const submitQuickAdd = (col: Column, lane: LaneDef) => {
    const raw = quickAddText.trim();
    if (!raw) {
      setQuickAddKey(null);
      return;
    }
    const parsed = parseQuickInput(raw, members);
    onCreateCard({
      boardId: board.id,
      columnId: col.id,
      subColumn: 'doing',
      title: parsed.title,
      serviceClass: parsed.serviceClass !== 'standard' ? parsed.serviceClass : lane.defaultPatch?.serviceClass || 'standard',
      assigneeId: parsed.assigneeId ?? lane.defaultPatch?.assigneeId ?? null,
      tags: parsed.tags.length > 0 ? parsed.tags : lane.defaultPatch?.tags || [],
      dueDate: parsed.dueDate,
    });
    setQuickAddText('');
    setQuickAddKey(null);
  };

  const renderCardsList = (col: Column, sub: SubColumnKey, lane: LaneDef) => {
    const list = cards
      .filter((c) => c.columnId === col.id && lane.filter(c) && (col.splitDoingDone ? c.subColumn === sub : true))
      .sort((a, b) => {
        // Expedite always bubbles to top inside a column
        const ea = a.serviceClass === 'expedite' ? 0 : 1;
        const eb = b.serviceClass === 'expedite' ? 0 : 1;
        if (ea !== eb) return ea - eb;
        return a.order - b.order;
      });

    return (
      <div className="space-y-2">
        {list.map((card) => (
          <KanbanCard
            key={card.id}
            card={card}
            member={card.assigneeId ? memberMap.get(card.assigneeId) : undefined}
            density={density}
            sle85={sle85}
            columns={board.columns}
            isSelected={selectedCardId === card.id}
            isWalkHighlighted={Boolean(walkColumnId === col.id && (card.blocked || (sle85 > 0 && !card.completedAt && card.committedAt && (Date.now() - new Date(card.committedAt).getTime()) / 86400000 >= sle85 * 0.85)))}
            onSelect={onSelectCard}
            onMoveTo={(cardId, targetColId, targetSub) => onMoveCard(cardId, targetColId, targetSub || 'doing')}
          />
        ))}
      </div>
    );
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="custom-scroll flex-1 overflow-auto p-4">
        <div className="inline-flex min-w-full flex-col gap-3">
          {/* Column Headers Row */}
          <div className="flex items-stretch gap-3">
            {board.columns.map((col, idx) => {
              const count = colWipCounts.get(col.id) || 0;
              const isOverWip = col.wipLimit !== null && count > col.wipLimit;
              const isAtWip = col.wipLimit !== null && count === col.wipLimit;
              const pct = col.wipLimit ? Math.min(100, (count / col.wipLimit) * 100) : 0;
              const isWalkFocus = walkColumnId === col.id;
              const doneSubCount = col.splitDoingDone
                ? allBoardCards.filter((c) => c.columnId === col.id && c.subColumn === 'done').length
                : 0;
              const nextCol = board.columns[idx + 1];
              const isBottleneckQueue = col.splitDoingDone && doneSubCount >= 2 && nextCol && (colWipCounts.get(nextCol.id) || 0) >= (nextCol.wipLimit ?? 99);

              return (
                  <div
                  key={col.id}
                  data-col-header-id={col.id}
                  className={`relative flex shrink-0 flex-col rounded-xl border px-3 py-2.5 transition-all ${
                    isOverWip ? 'wip-exceeded-ring' : ''
                  }`}
                  style={{
                    width: col.splitDoingDone ? '480px' : '272px',
                    backgroundColor: 'var(--bg-column)',
                    borderColor: isWalkFocus
                      ? '#f59e0b'
                      : isOverWip
                      ? 'rgba(239,68,68,0.6)'
                      : col.isCommitmentPoint
                      ? 'rgba(99,102,241,0.45)'
                      : 'var(--border-subtle)',
                  }}
                >
                  {/* Commitment / Delivery point ribbon */}
                  {col.isCommitmentPoint && (
                    <div
                      className="mb-1.5 inline-flex w-fit items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
                      style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                    >
                      <Flag className="h-2.5 w-2.5" /> Punto de Compromiso
                    </div>
                  )}
                  {col.isDeliveryPoint && (
                    <div className="mb-1.5 inline-flex w-fit items-center gap-1 rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-400">
                      <ShieldCheck className="h-2.5 w-2.5" /> Punto de Entrega
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <h2 className="truncate text-[13px] font-semibold tracking-tight">{col.title}</h2>
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-mono-id text-[11px] font-semibold tabular-nums ${
                          isOverWip
                            ? 'bg-red-500/20 text-red-400'
                            : isAtWip
                            ? 'bg-amber-500/20 text-amber-400'
                            : ''
                        }`}
                        style={!isOverWip && !isAtWip ? { backgroundColor: 'var(--border-subtle)', color: 'var(--text-secondary)' } : undefined}
                        title={col.wipLimit ? `WIP: ${count} de ${col.wipLimit} (${board.wipEnforcement === 'hard' ? 'límite duro' : 'límite suave'})` : 'Sin límite WIP'}
                      >
                        {count}
                        {col.wipLimit !== null && <span className="opacity-65">/{col.wipLimit}</span>}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => setPolicyOpenColId(policyOpenColId === col.id ? null : col.id)}
                        className="flex h-6 w-6 items-center justify-center rounded-md transition-colors hover:bg-black/10 dark:hover:bg-white/10"
                        style={{ color: policyOpenColId === col.id ? 'var(--accent-text)' : 'var(--text-muted)' }}
                        title="Ver política explícita (DoR / DoD)"
                        aria-label={`Ver política de ${col.title}`}
                      >
                        <Info className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => {
                          setQuickAddKey(`${col.id}::${lanes[0].id}`);
                          setQuickAddText('');
                        }}
                        className="flex h-6 w-6 items-center justify-center rounded-md transition-colors hover:bg-black/10 dark:hover:bg-white/10"
                        style={{ color: 'var(--text-muted)' }}
                        title={`Añadir tarjeta en ${col.title}`}
                        aria-label={`Añadir tarjeta en ${col.title}`}
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* WIP occupancy bar */}
                  {col.wipLimit !== null && (
                    <div className="mt-2 h-1 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--border-subtle)' }}>
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: isOverWip ? '#ef4444' : isAtWip ? '#f59e0b' : '#6366f1',
                        }}
                      />
                    </div>
                  )}

                  {/* Bottleneck hint */}
                  {isBottleneckQueue && (
                    <div className="mt-2 flex items-center gap-1.5 rounded-md bg-amber-500/15 px-2 py-1 text-[10px] font-medium text-amber-400">
                      <AlertTriangle className="h-3 w-3 shrink-0" />
                      Cola Done llena → haz swarming en {nextCol.title}
                    </div>
                  )}

                  {/* Split subcolumn labels */}
                  {col.splitDoingDone && (
                    <div className="mt-2 grid grid-cols-2 gap-2 text-center text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                      <div className="rounded py-0.5" style={{ backgroundColor: 'var(--bg-column-inner)' }}>
                        Doing ({allBoardCards.filter((c) => c.columnId === col.id && c.subColumn === 'doing').length})
                      </div>
                      <div className="rounded py-0.5" style={{ backgroundColor: 'var(--bg-column-inner)' }}>
                        Done ({doneSubCount})
                      </div>
                    </div>
                  )}

                  {/* Explicit policy popover */}
                  {policyOpenColId === col.id && (
                    <div className="elevated-surface absolute left-0 right-0 top-full z-30 mt-1.5 rounded-xl p-3 text-xs animate-fade-in">
                      <div className="mb-1 flex items-center justify-between">
                        <span className="font-semibold" style={{ color: 'var(--accent-text)' }}>
                          Política explícita · {col.title}
                        </span>
                        <button onClick={() => setPolicyOpenColId(null)} className="rounded p-0.5 hover:bg-white/10">
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                        {col.policy || 'Sin política definida. Edítala en Políticas & Ajustes.'}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Swimlanes Body */}
          {lanes.map((lane) => {
            const laneCount = cards.filter(lane.filter).length;
            return (
              <section key={lane.id} className="flex flex-col gap-2">
                {swimlane !== 'none' && (
                  <div className="sticky left-0 flex items-center gap-2 px-1 py-1">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: lane.accent || '#6366f1' }} />
                    <span className="text-xs font-semibold">{lane.title}</span>
                    <span className="rounded-md px-1.5 py-0.5 font-mono-id text-[10px]" style={{ backgroundColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                      {laneCount}
                    </span>
                    {lane.subtitle && (
                      <span className="hidden md:inline text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        — {lane.subtitle}
                      </span>
                    )}
                  </div>
                )}

                <div className="flex items-stretch gap-3">
                  {board.columns.map((col) => {
                    const qaKey = `${col.id}::${lane.id}`;
                    const isAdding = quickAddKey === qaKey;

                    return (
                      <div
                        key={`${col.id}-${lane.id}`}
                        className="flex shrink-0 flex-col rounded-xl border p-2 transition-colors"
                        style={{
                          width: col.splitDoingDone ? '480px' : '272px',
                          minHeight: swimlane === 'none' ? 'calc(100vh - 255px)' : '116px',
                          backgroundColor: 'var(--bg-column)',
                          borderColor: walkColumnId === col.id ? 'rgba(245,158,11,0.55)' : 'var(--border-subtle)',
                          opacity: walkColumnId && walkColumnId !== col.id ? 0.55 : 1,
                        }}
                      >
                        {col.splitDoingDone ? (
                          <div className="grid flex-1 grid-cols-2 gap-2">
                            <DropZone
                              id={encodeDropId(col.id, 'doing', lane.id)}
                              className="flex min-h-[84px] flex-col rounded-lg p-1.5 transition-colors"
                              style={{ backgroundColor: 'var(--bg-column-inner)' }}
                            >
                              {renderCardsList(col, 'doing', lane)}
                            </DropZone>
                            <DropZone
                              id={encodeDropId(col.id, 'done', lane.id)}
                              className="flex min-h-[84px] flex-col rounded-lg border border-dashed p-1.5 transition-colors"
                              style={{
                                backgroundColor: 'var(--bg-column-inner)',
                                borderColor: 'var(--border-subtle)',
                              }}
                            >
                              {renderCardsList(col, 'done', lane)}
                            </DropZone>
                          </div>
                        ) : (
                          <DropZone
                            id={encodeDropId(col.id, 'doing', lane.id)}
                            className="flex flex-1 min-h-[84px] flex-col rounded-lg p-1 transition-colors"
                          >
                            {renderCardsList(col, 'doing', lane)}
                          </DropZone>
                        )}

                        {/* Inline Quick Add */}
                        <div className="mt-2">
                          {isAdding ? (
                            <div className="card-surface rounded-xl p-2">
                              <textarea
                                autoFocus
                                rows={2}
                                value={quickAddText}
                                onChange={(e) => setQuickAddText(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' && !e.shiftKey) {
                                    e.preventDefault();
                                    submitQuickAdd(col, lane);
                                  } else if (e.key === 'Escape') {
                                    setQuickAddKey(null);
                                  }
                                }}
                                placeholder="Título… prueba !urgente @ana #api"
                                className="w-full resize-none bg-transparent text-xs outline-none"
                                style={{ color: 'var(--text-primary)' }}
                              />
                              <div className="mt-1.5 flex items-center justify-between gap-2">
                                <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                                  Enter guarda · Esc cancela
                                </span>
                                <div className="flex gap-1">
                                  <button
                                    onClick={() => setQuickAddKey(null)}
                                    className="rounded-md px-2 py-1 text-[11px] hover:bg-white/10"
                                    style={{ color: 'var(--text-muted)' }}
                                  >
                                    Cancelar
                                  </button>
                                  <button
                                    onClick={() => submitQuickAdd(col, lane)}
                                    className="rounded-md px-2.5 py-1 text-[11px] font-semibold text-white"
                                    style={{ backgroundColor: 'var(--accent)' }}
                                  >
                                    Añadir
                                  </button>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <button
                              onClick={() => {
                                setQuickAddKey(qaKey);
                                setQuickAddText('');
                              }}
                              className="flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs transition-colors hover:bg-black/5 dark:hover:bg-white/[0.05]"
                              style={{ color: 'var(--text-muted)' }}
                            >
                              <Plus className="h-3.5 w-3.5" />
                              <span>Añadir tarjeta</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>

      {/* Drag Overlay */}
      <DragOverlay dropAnimation={{ duration: 150, easing: 'cubic-bezier(0.2, 0, 0, 1)' }}>
        {activeCard ? (
          <div style={{ width: '266px' }}>
            <KanbanCard
              card={activeCard}
              member={activeCard.assigneeId ? memberMap.get(activeCard.assigneeId) : undefined}
              density={density}
              sle85={sle85}
              columns={board.columns}
              isSelected={false}
              isDragOverlay
              onSelect={() => {}}
              onMoveTo={() => {}}
            />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
};
