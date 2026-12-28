import React, { useState } from 'react';
import {
  AlertOctagon,
  Calendar,
  CheckSquare,
  Clock,
  MessageSquare,
  Plus,
  Send,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import {
  Board,
  Card,
  Initiative,
  Member,
  SERVICE_CLASS_META,
  ServiceClass,
  SubColumnKey,
} from '../types';
import { computeTimeInColumns, formatDays, getCardAgeDays } from '../utils/metrics';

interface CardInspectorProps {
  card: Card;
  board: Board;
  members: Member[];
  initiatives: Initiative[];
  sle85: number;
  onClose: () => void;
  onUpdate: (cardId: string, patch: Partial<Card>) => void;
  onMove: (cardId: string, colId: string, sub?: SubColumnKey) => void;
  onDelete: (cardId: string) => void;
  onAddSubtask: (cardId: string, title: string) => void;
  onToggleSubtask: (cardId: string, subtaskId: string) => void;
  onDeleteSubtask: (cardId: string, subtaskId: string) => void;
  onAddComment: (cardId: string, text: string) => void;
}

export const CardInspector: React.FC<CardInspectorProps> = ({
  card,
  board,
  members,
  initiatives,
  sle85,
  onClose,
  onUpdate,
  onMove,
  onDelete,
  onAddSubtask,
  onToggleSubtask,
  onDeleteSubtask,
  onAddComment,
}) => {
  const [newSubtask, setNewSubtask] = useState('');
  const [newComment, setNewComment] = useState('');
  const [newTag, setNewTag] = useState('');
  const [blockDraft, setBlockDraft] = useState(card.blockedReason);
  const [showBlockForm, setShowBlockForm] = useState(false);

  const currentCol = board.columns.find((c) => c.id === card.columnId);
  const ageDays = getCardAgeDays(card);
  const timeInCols = computeTimeInColumns(card, board);
  const totalTime = timeInCols.reduce((s, x) => s + x.days, 0) || 1;
  const memberMap = new Map(members.map((m) => [m.id, m]));
  const doneSub = card.subtasks.filter((s) => s.done).length;

  const handleToggleBlock = () => {
    if (card.blocked) {
      onUpdate(card.id, { blocked: false, blockedReason: '' });
      setShowBlockForm(false);
    } else {
      setBlockDraft(card.blockedReason);
      setShowBlockForm(true);
    }
  };

  const confirmBlock = () => {
    onUpdate(card.id, {
      blocked: true,
      blockedReason: blockDraft.trim() || 'Bloqueo sin especificar',
    });
    setShowBlockForm(false);
  };

  const addTag = () => {
    const t = newTag.trim().toLowerCase().replace(/^#/, '');
    if (!t || card.tags.includes(t)) return;
    onUpdate(card.id, { tags: [...card.tags, t] });
    setNewTag('');
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end" role="dialog" aria-modal="true" aria-label={`Detalle de ${card.code}`}>
      <div className="flex-1 bg-black/40 backdrop-blur-[1px] animate-fade-in" onClick={onClose} />
      <aside
        className="elevated-surface custom-scroll animate-panel-in flex h-full w-full max-w-xl flex-col overflow-y-auto border-l"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        {/* Header */}
        <div
          className="sticky top-0 z-10 flex items-center justify-between border-b px-5 py-3.5 backdrop-blur-md"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}
        >
          <div className="flex items-center gap-2.5">
            <span
              className="rounded-md px-2 py-0.5 font-mono-id text-xs font-semibold"
              style={{ backgroundColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            >
              {card.code}
            </span>
            <span className="inline-flex items-center gap-1 text-xs tabular-nums" style={{ color: ageDays > sle85 && sle85 > 0 && !card.completedAt ? '#f87171' : 'var(--text-muted)' }}>
              <Clock className="h-3.5 w-3.5" />
              {formatDays(ageDays)} {card.completedAt ? 'ciclo' : 'en flujo'}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={handleToggleBlock}
              className="flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors"
              style={{
                borderColor: card.blocked ? 'rgba(239,68,68,0.5)' : 'var(--border-subtle)',
                backgroundColor: card.blocked ? 'rgba(239,68,68,0.16)' : 'transparent',
                color: card.blocked ? '#f87171' : 'var(--text-secondary)',
              }}
            >
              <AlertOctagon className="h-3.5 w-3.5" />
              {card.blocked ? 'Desbloquear' : 'Bloquear'}
            </button>
            <button
              onClick={() => {
                onDelete(card.id);
                onClose();
              }}
              title="Eliminar tarjeta"
              aria-label="Eliminar tarjeta"
              className="flex h-8 w-8 items-center justify-center rounded-lg transition-colors hover:bg-red-500/15 hover:text-red-400"
              style={{ color: 'var(--text-muted)' }}
            >
              <Trash2 className="h-4 w-4" />
            </button>
            <button
              onClick={onClose}
              aria-label="Cerrar panel"
              className="flex h-8 w-8 items-center justify-center rounded-lg transition-colors hover:bg-black/10 dark:hover:bg-white/10"
              style={{ color: 'var(--text-muted)' }}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="space-y-6 p-5">
          {/* Block form */}
          {showBlockForm && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3.5 animate-fade-in">
              <div className="mb-2 text-xs font-semibold text-red-400">
                Motivo del bloqueo (obligatorio para medir Blocked Time)
              </div>
              <input
                autoFocus
                type="text"
                value={blockDraft}
                onChange={(e) => setBlockDraft(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && confirmBlock()}
                placeholder="Ej. Esperando aprobación legal o credenciales staging…"
                className="w-full rounded-lg border border-red-500/30 bg-black/20 px-3 py-2 text-xs text-white outline-none focus:border-red-400"
              />
              <div className="mt-2 flex justify-end gap-2">
                <button onClick={() => setShowBlockForm(false)} className="rounded-md px-2.5 py-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Cancelar
                </button>
                <button onClick={confirmBlock} className="rounded-md bg-red-500 px-3 py-1 text-xs font-semibold text-white">
                  Confirmar bloqueo
                </button>
              </div>
            </div>
          )}

          {card.blocked && !showBlockForm && (
            <div className="flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
              <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <div>
                <div className="font-semibold text-red-400">Tarjeta bloqueada</div>
                <div className="mt-0.5">{card.blockedReason}</div>
              </div>
            </div>
          )}

          {/* Title & Description */}
          <div>
            <input
              type="text"
              value={card.title}
              onChange={(e) => onUpdate(card.id, { title: e.target.value })}
              className="w-full bg-transparent text-lg font-semibold leading-snug tracking-tight outline-none"
              style={{ color: 'var(--text-primary)' }}
              aria-label="Título de la tarjeta"
            />
            <textarea
              rows={3}
              value={card.description}
              onChange={(e) => onUpdate(card.id, { description: e.target.value })}
              placeholder="Añade contexto, criterios de aceptación o hipótesis…"
              className="mt-3 w-full resize-y rounded-xl border bg-transparent p-3 text-sm leading-relaxed outline-none transition-colors focus:border-indigo-500"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            />
          </div>

          {/* Structured Metadata Grid */}
          <div className="grid grid-cols-2 gap-3 rounded-xl border p-3.5" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-column-inner)' }}>
            <div>
              <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
                Columna
              </label>
              <select
                value={card.columnId}
                onChange={(e) => onMove(card.id, e.target.value, 'doing')}
                className="w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none focus:border-indigo-500"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)' }}
              >
                {board.columns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>

            {currentCol?.splitDoingDone ? (
              <div>
                <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
                  Subestado
                </label>
                <div className="grid grid-cols-2 gap-1 rounded-lg border p-0.5" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}>
                  {(['doing', 'done'] as const).map((sub) => (
                    <button
                      key={sub}
                      onClick={() => onMove(card.id, card.columnId, sub)}
                      className="rounded-md py-1 text-xs font-medium capitalize transition-colors"
                      style={{
                        backgroundColor: card.subColumn === sub ? 'var(--accent-soft)' : 'transparent',
                        color: card.subColumn === sub ? 'var(--accent-text)' : 'var(--text-muted)',
                      }}
                    >
                      {sub}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div>
                <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
                  Fecha límite
                </label>
                <div className="relative">
                  <Calendar className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
                  <input
                    type="date"
                    value={card.dueDate || ''}
                    onChange={(e) => onUpdate(card.id, { dueDate: e.target.value || null })}
                    className="w-full rounded-lg border pl-7 pr-2 py-1.5 text-xs outline-none focus:border-indigo-500"
                    style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)' }}
                  />
                </div>
              </div>
            )}

            <div>
              <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
                Clase de Servicio
              </label>
              <select
                value={card.serviceClass}
                onChange={(e) => onUpdate(card.id, { serviceClass: e.target.value as ServiceClass })}
                className="w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none focus:border-indigo-500"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)' }}
              >
                {(Object.keys(SERVICE_CLASS_META) as ServiceClass[]).map((sc) => (
                  <option key={sc} value={sc}>
                    {SERVICE_CLASS_META[sc].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
                Responsable
              </label>
              <select
                value={card.assigneeId || ''}
                onChange={(e) => onUpdate(card.id, { assigneeId: e.target.value || null })}
                className="w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none focus:border-indigo-500"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)' }}
              >
                <option value="">Sin asignar</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.role})
                  </option>
                ))}
              </select>
            </div>

            <div className="col-span-2">
              <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
                Iniciativa Estratégica vinculada (FL3)
              </label>
              <select
                value={card.initiativeId || ''}
                onChange={(e) => onUpdate(card.id, { initiativeId: e.target.value || null })}
                className="w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none focus:border-indigo-500"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)' }}
              >
                <option value="">Ninguna</option>
                {initiatives.map((init) => (
                  <option key={init.id} value={init.id}>
                    {init.code} · {init.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Tags */}
          <div>
            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              <Tag className="h-3.5 w-3.5" /> Etiquetas
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {card.tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium"
                  style={{ backgroundColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                >
                  #{tag}
                  <button
                    onClick={() => onUpdate(card.id, { tags: card.tags.filter((t) => t !== tag) })}
                    className="rounded hover:text-red-400"
                    aria-label={`Quitar etiqueta ${tag}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
              <input
                type="text"
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addTag())}
                placeholder="+ etiqueta"
                className="h-6 w-24 rounded-md border border-dashed bg-transparent px-2 text-xs outline-none focus:border-indigo-500"
                style={{ borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
              />
            </div>
          </div>

          {/* Time in Column Breakdown */}
          {timeInCols.length > 0 && (
            <div>
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-semibold" style={{ color: 'var(--text-secondary)' }}>
                  Tiempo por etapa (Flujo real)
                </span>
                <span className="font-mono-id tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  Total: {totalTime < 15 ? `${totalTime.toFixed(1).replace(/\.0$/, '')}d` : formatDays(totalTime)}
                </span>
              </div>
              <div className="flex h-2.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--border-subtle)' }}>
                {timeInCols.map((item, i) => {
                  const palette = ['#6366f1', '#8b5cf6', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899'];
                  return (
                    <div
                      key={item.columnId}
                      style={{
                        width: `${(item.days / totalTime) * 100}%`,
                        backgroundColor: palette[i % palette.length],
                      }}
                      title={`${item.title}: ${formatDays(item.days)}`}
                    />
                  );
                })}
              </div>
              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                {timeInCols.map((item, i) => {
                  const palette = ['#6366f1', '#8b5cf6', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899'];
                  return (
                    <span key={item.columnId} className="inline-flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: palette[i % palette.length] }} />
                      {item.title}: <strong style={{ color: 'var(--text-secondary)' }}>{formatDays(item.days)}</strong>
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {/* Subtasks Checklist */}
          <div>
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-semibold" style={{ color: 'var(--text-secondary)' }}>
                <CheckSquare className="h-3.5 w-3.5" /> Checklist / Subtareas
              </span>
              {card.subtasks.length > 0 && (
                <span className="font-mono-id tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  {doneSub}/{card.subtasks.length}
                </span>
              )}
            </div>
            <div className="space-y-1.5">
              {card.subtasks.map((st) => (
                <div
                  key={st.id}
                  className="flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs"
                  style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
                >
                  <label className="flex flex-1 cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={st.done}
                      onChange={() => onToggleSubtask(card.id, st.id)}
                      className="h-3.5 w-3.5 rounded accent-indigo-500"
                    />
                    <span className={st.done ? 'line-through opacity-55' : ''}>{st.title}</span>
                  </label>
                  <button
                    onClick={() => onDeleteSubtask(card.id, st.id)}
                    className="rounded p-0.5 opacity-50 hover:text-red-400 hover:opacity-100"
                    aria-label="Eliminar subtarea"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newSubtask}
                  onChange={(e) => setNewSubtask(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && newSubtask.trim()) {
                      onAddSubtask(card.id, newSubtask);
                      setNewSubtask('');
                    }
                  }}
                  placeholder="Añadir paso o criterio…"
                  className="flex-1 rounded-lg border bg-transparent px-3 py-1.5 text-xs outline-none focus:border-indigo-500"
                  style={{ borderColor: 'var(--border-subtle)' }}
                />
                <button
                  onClick={() => {
                    if (!newSubtask.trim()) return;
                    onAddSubtask(card.id, newSubtask);
                    setNewSubtask('');
                  }}
                  className="flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium hover:bg-white/10"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                >
                  <Plus className="h-3.5 w-3.5" /> Añadir
                </button>
              </div>
            </div>
          </div>

          {/* Comments */}
          <div>
            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              <MessageSquare className="h-3.5 w-3.5" /> Notas y comentarios ({card.comments.length})
            </div>
            <div className="space-y-2">
              {card.comments.map((cm) => {
                const author = memberMap.get(cm.authorId);
                return (
                  <div
                    key={cm.id}
                    className="rounded-xl border p-3 text-xs"
                    style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
                  >
                    <div className="mb-1 flex items-center justify-between">
                      <span className="font-semibold">{author?.name || 'Equipo'}</span>
                      <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                        {new Date(cm.createdAt).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })}
                      </span>
                    </div>
                    <p className="leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      {cm.text}
                    </p>
                  </div>
                );
              })}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && newComment.trim()) {
                      onAddComment(card.id, newComment);
                      setNewComment('');
                    }
                  }}
                  placeholder="Escribir actualización…"
                  className="flex-1 rounded-lg border bg-transparent px-3 py-1.5 text-xs outline-none focus:border-indigo-500"
                  style={{ borderColor: 'var(--border-subtle)' }}
                />
                <button
                  onClick={() => {
                    if (!newComment.trim()) return;
                    onAddComment(card.id, newComment);
                    setNewComment('');
                  }}
                  className="flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-white"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
};
