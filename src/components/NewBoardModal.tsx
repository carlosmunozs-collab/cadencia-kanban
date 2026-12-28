import React, { useState } from 'react';
import { Layers, X } from 'lucide-react';
import { BOARD_TEMPLATES, BoardTemplate } from '../data/seed';

interface NewBoardModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (tpl: BoardTemplate, customName?: string, customPrefix?: string) => void;
}

export const NewBoardModal: React.FC<NewBoardModalProps> = ({ open, onClose, onCreate }) => {
  const [selected, setSelected] = useState<BoardTemplate>(BOARD_TEMPLATES[0]);
  const [name, setName] = useState('');
  const [prefix, setPrefix] = useState('');

  if (!open) return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreate(selected, name || selected.name, prefix || selected.prefix);
    setName('');
    setPrefix('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Crear nuevo tablero">
      <div className="fixed inset-0 bg-black/55 backdrop-blur-[2px]" onClick={onClose} />
      <form
        onSubmit={submit}
        className="elevated-surface animate-modal-in relative z-10 flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border"
        style={{ borderColor: 'var(--border-strong)' }}
      >
        <div className="flex items-center justify-between border-b px-5 py-4" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="flex items-center gap-2.5">
            <Layers className="h-5 w-5 text-indigo-400" />
            <div>
              <h2 className="text-base font-semibold">Nuevo tablero desde plantilla de industria</h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Configurado con límites WIP, políticas DoR/DoD y columnas probadas por referentes.
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1 hover:bg-white/10">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="custom-scroll flex-1 overflow-y-auto p-5 space-y-4">
          <div className="grid gap-2.5 sm:grid-cols-2">
            {BOARD_TEMPLATES.map((tpl) => {
              const active = selected.id === tpl.id;
              return (
                <button
                  type="button"
                  key={tpl.id}
                  onClick={() => {
                    setSelected(tpl);
                    setName(tpl.name);
                    setPrefix(tpl.prefix);
                  }}
                  className="rounded-xl border p-3.5 text-left transition-all"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-column-inner)',
                    borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-[13px] font-semibold">
                      <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: tpl.accent }} />
                      {tpl.name}
                    </span>
                    <span className="rounded px-1.5 py-0.5 font-mono-id text-[10px]" style={{ backgroundColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                      FL{tpl.flightLevel}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {tpl.description}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {tpl.columns.map((c) => (
                      <span
                        key={c.title}
                        className="rounded px-1.5 py-0.5 text-[9px] font-medium"
                        style={{ backgroundColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
                      >
                        {c.title}
                        {c.splitDoingDone ? ' (D/D)' : ''}
                      </span>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid gap-3 border-t pt-4 sm:grid-cols-3" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium">Nombre del tablero</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={selected.name}
                className="w-full rounded-lg border bg-transparent px-3 py-2 text-xs outline-none focus:border-indigo-500"
                style={{ borderColor: 'var(--border-subtle)' }}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Prefijo</label>
              <input
                type="text"
                maxLength={5}
                value={prefix}
                onChange={(e) => setPrefix(e.target.value.toUpperCase())}
                placeholder={selected.prefix}
                className="w-full rounded-lg border bg-transparent px-3 py-2 font-mono-id text-xs uppercase outline-none focus:border-indigo-500"
                style={{ borderColor: 'var(--border-subtle)' }}
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t px-5 py-3.5" style={{ borderColor: 'var(--border-subtle)' }}>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3 py-1.5 text-xs font-medium hover:bg-white/10"
            style={{ color: 'var(--text-secondary)' }}
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="rounded-lg px-4 py-1.5 text-xs font-semibold text-white"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            Crear tablero
          </button>
        </div>
      </form>
    </div>
  );
};
