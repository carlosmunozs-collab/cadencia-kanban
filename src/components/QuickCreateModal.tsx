import React, { useMemo, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { Board, Member, SERVICE_CLASS_META, ServiceClass } from '../types';
import { parseQuickInput } from '../utils/quickParse';

interface QuickCreateModalProps {
  open: boolean;
  board: Board;
  members: Member[];
  onClose: () => void;
  onCreate: (input: {
    boardId: string;
    columnId: string;
    title: string;
    description?: string;
    serviceClass: ServiceClass;
    assigneeId: string | null;
    tags: string[];
    dueDate: string | null;
  }) => void;
}

export const QuickCreateModal: React.FC<QuickCreateModalProps> = ({
  open,
  board,
  members,
  onClose,
  onCreate,
}) => {
  const [rawTitle, setRawTitle] = useState('');
  const [description, setDescription] = useState('');
  const [colId, setColId] = useState(board.columns[0]?.id || '');

  React.useEffect(() => {
    if (open) setColId(board.columns[0]?.id || '');
  }, [open, board.id, board.columns]);

  const parsed = useMemo(() => parseQuickInput(rawTitle, members), [rawTitle, members]);

  if (!open) return null;

  const targetCol = board.columns.find((c) => c.id === colId)?.id || board.columns[0]?.id;
  const assignee = members.find((m) => m.id === parsed.assigneeId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawTitle.trim() || !targetCol) return;
    onCreate({
      boardId: board.id,
      columnId: targetCol,
      title: parsed.title,
      description,
      serviceClass: parsed.serviceClass,
      assigneeId: parsed.assigneeId,
      tags: parsed.tags,
      dueDate: parsed.dueDate,
    });
    setRawTitle('');
    setDescription('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[14vh]" role="dialog" aria-modal="true" aria-label="Nueva tarjeta">
      <div className="fixed inset-0 bg-black/50 backdrop-blur-[2px]" onClick={onClose} />
      <form
        onSubmit={handleSubmit}
        className="elevated-surface animate-modal-in relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border"
        style={{ borderColor: 'var(--border-strong)' }}
      >
        <div className="flex items-center justify-between border-b px-4 py-3" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="flex items-center gap-2 text-xs font-semibold">
            <Sparkles className="h-4 w-4 text-indigo-400" />
            <span>Captura rápida en {board.name}</span>
          </div>
          <button type="button" onClick={onClose} className="rounded p-1 hover:bg-white/10">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 p-4">
          <input
            autoFocus
            type="text"
            value={rawTitle}
            onChange={(e) => setRawTitle(e.target.value)}
            placeholder="Ej: Corregir timeout API !urgente @ana #pagos ^2026-12-31"
            className="w-full bg-transparent text-base font-medium outline-none"
            style={{ color: 'var(--text-primary)' }}
          />
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Contexto adicional o criterios de aceptación (opcional)…"
            className="w-full resize-none rounded-xl border bg-transparent p-2.5 text-xs outline-none focus:border-indigo-500"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
          />

          {/* Live parsed preview chips */}
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span
              className="rounded-md px-2 py-0.5 font-semibold"
              style={{
                backgroundColor: SERVICE_CLASS_META[parsed.serviceClass].badgeBg,
                color: SERVICE_CLASS_META[parsed.serviceClass].badgeText,
              }}
            >
              {SERVICE_CLASS_META[parsed.serviceClass].short}
            </span>
            {assignee && (
              <span className="rounded-md px-2 py-0.5 font-medium" style={{ backgroundColor: 'var(--border-subtle)' }}>
                @{assignee.name}
              </span>
            )}
            {parsed.tags.map((t) => (
              <span key={t} className="rounded-md px-2 py-0.5 font-medium" style={{ backgroundColor: 'var(--border-subtle)' }}>
                #{t}
              </span>
            ))}
            {parsed.dueDate && (
              <span className="rounded-md px-2 py-0.5 font-mono-id" style={{ backgroundColor: 'var(--border-subtle)' }}>
                ^{parsed.dueDate}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between border-t px-4 py-3" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-column-inner)' }}>
          <select
            value={targetCol}
            onChange={(e) => setColId(e.target.value)}
            className="rounded-lg border px-2.5 py-1.5 text-xs outline-none"
            style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)' }}
          >
            {board.columns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2">
            <span className="hidden sm:inline text-[10px]" style={{ color: 'var(--text-muted)' }}>
              Tokens: !urgente !fija !deuda @nombre #tag
            </span>
            <button
              type="submit"
              disabled={!rawTitle.trim()}
              className="rounded-lg px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-40"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              Crear tarjeta
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
