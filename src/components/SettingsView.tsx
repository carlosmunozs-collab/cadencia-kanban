import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Database,
  Download,
  HardDriveDownload,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import { AppState, Board, Column, ColumnStage } from '../types';

interface SettingsViewProps {
  board: Board;
  state: AppState;
  serverAvailable: boolean;
  dbPath: string;
  onUpdateBoard: (boardId: string, patch: Partial<Board>) => void;
  onDeleteBoard: (boardId: string) => void;
  onAddColumn: (boardId: string, col: Omit<Column, 'id'>) => void;
  onUpdateColumn: (boardId: string, colId: string, patch: Partial<Column>) => void;
  onMoveColumn: (boardId: string, colId: string, dir: -1 | 1) => void;
  onDeleteColumn: (boardId: string, colId: string) => void;
  onImportState: (data: AppState) => boolean;
  onResetDemo: () => void;
  onStartBlank: () => void;
  onToast: (text: string, tone: 'success' | 'info' | 'warning' | 'error') => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  board,
  state,
  serverAvailable,
  dbPath,
  onUpdateBoard,
  onDeleteBoard,
  onAddColumn,
  onUpdateColumn,
  onMoveColumn,
  onDeleteColumn,
  onImportState,
  onResetDemo,
  onStartBlank,
  onToast,
}) => {
  const [newColTitle, setNewColTitle] = useState('');
  const [newColStage, setNewColStage] = useState<ColumnStage>('active');
  const [backups, setBackups] = useState<{ name: string; size: number; mtime: string }[]>([]);

  const loadBackups = async () => {
    if (!serverAvailable) return;
    try {
      const res = await fetch('/api/backups');
      const data = await res.json();
      setBackups(data.backups || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadBackups();
  }, [serverAvailable]);

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cadencia-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onToast('Respaldo JSON descargado', 'success');
  };

  const exportCsv = () => {
    const boardCards = state.cards.filter((c) => c.boardId === board.id);
    const colTitle = new Map(board.columns.map((c) => [c.id, c.title]));
    const memName = new Map(state.members.map((m) => [m.id, m.name]));
    const header = ['Codigo', 'Titulo', 'Columna', 'Subestado', 'Clase', 'Responsable', 'Bloqueada', 'MotivoBloqueo', 'Etiquetas', 'Creada', 'Comprometida', 'Completada'];
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = boardCards.map((c) => [
      c.code,
      c.title,
      colTitle.get(c.columnId) || '',
      c.subColumn,
      c.serviceClass,
      c.assigneeId ? memName.get(c.assigneeId) || '' : '',
      c.blocked ? 'SI' : 'NO',
      c.blockedReason,
      c.tags.join(';'),
      c.createdAt,
      c.committedAt || '',
      c.completedAt || '',
    ].map(esc).join(','));
    const blob = new Blob([[header.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${board.prefix.toLowerCase()}-tarjetas-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onToast('CSV del tablero exportado', 'success');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      onImportState(JSON.parse(text));
    } catch {
      onToast('No se pudo leer el archivo JSON', 'error');
    }
    e.target.value = '';
  };

  const triggerManualBackup = async () => {
    try {
      const res = await fetch('/api/backups', { method: 'POST' });
      if (res.ok) {
        onToast('Respaldo local creado en disco', 'success');
        loadBackups();
      }
    } catch {
      onToast('No se pudo crear el respaldo', 'error');
    }
  };

  const restoreBackup = async (name: string) => {
    try {
      const res = await fetch(`/api/backups/${encodeURIComponent(name)}`, { method: 'POST' });
      const payload = await res.json();
      if (payload.ok && payload.data) {
        onImportState(payload.data);
      }
    } catch {
      onToast('Error al restaurar respaldo', 'error');
    }
  };

  return (
    <div className="custom-scroll flex-1 overflow-y-auto p-5">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Board General Settings */}
        <section
          className="rounded-2xl border p-5"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold">Configuración del tablero: {board.name}</h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Ajusta el comportamiento de límites WIP, nivel Flight Level y objetivo SLE.
              </p>
            </div>
            {state.boards.length > 1 && (
              <button
                onClick={() => onDeleteBoard(board.id)}
                className="flex items-center gap-1.5 rounded-lg border border-red-500/30 px-2.5 py-1.5 text-xs font-medium text-red-400 hover:bg-red-500/15"
              >
                <Trash2 className="h-3.5 w-3.5" /> Eliminar tablero
              </button>
            )}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Nombre</label>
              <input
                type="text"
                value={board.name}
                onChange={(e) => onUpdateBoard(board.id, { name: e.target.value })}
                className="w-full rounded-lg border bg-transparent px-3 py-2 text-xs outline-none focus:border-indigo-500"
                style={{ borderColor: 'var(--border-subtle)' }}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Aplicación de Límites WIP</label>
              <select
                value={board.wipEnforcement}
                onChange={(e) => onUpdateBoard(board.id, { wipEnforcement: e.target.value as 'soft' | 'hard' })}
                className="w-full rounded-lg border px-3 py-2 text-xs outline-none"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-canvas)' }}
              >
                <option value="soft">Suave (advierte visualmente, permite mover)</option>
                <option value="hard">Duro (bloquea movimiento si supera WIP, salvo Expedite)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Prefijo de códigos</label>
              <input
                type="text"
                value={board.prefix}
                maxLength={5}
                onChange={(e) => onUpdateBoard(board.id, { prefix: e.target.value.toUpperCase() })}
                className="w-full rounded-lg border bg-transparent px-3 py-2 font-mono-id text-xs uppercase outline-none focus:border-indigo-500"
                style={{ borderColor: 'var(--border-subtle)' }}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">SLE objetivo manual (días, vacío = auto p85)</label>
              <input
                type="number"
                min={1}
                placeholder="Automático (percentil 85 histórico)"
                value={board.sleTargetDays ?? ''}
                onChange={(e) =>
                  onUpdateBoard(board.id, {
                    sleTargetDays: e.target.value ? Math.max(1, Number(e.target.value)) : null,
                  })
                }
                className="w-full rounded-lg border bg-transparent px-3 py-2 text-xs outline-none focus:border-indigo-500"
                style={{ borderColor: 'var(--border-subtle)' }}
              />
            </div>
          </div>
        </section>

        {/* Columns, WIP, Doing/Done & Explicit Policies Builder */}
        <section
          className="rounded-2xl border p-5"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <h3 className="text-base font-semibold">Columnas, Subcolumnas Doing/Done y Políticas Explícitas</h3>
          <p className="mb-4 text-xs" style={{ color: 'var(--text-muted)' }}>
            Activa la división Doing/Done en etapas de ejecución o revisión para hacer visibles colas ocultas y cuellos de botella.
          </p>

          <div className="space-y-3">
            {board.columns.map((col, idx) => (
              <div
                key={col.id}
                className="rounded-xl border p-3.5"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-column-inner)' }}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex gap-1">
                    <button
                      onClick={() => onMoveColumn(board.id, col.id, -1)}
                      disabled={idx === 0}
                      className="rounded border p-1 disabled:opacity-25 hover:bg-white/10"
                      style={{ borderColor: 'var(--border-subtle)' }}
                      title="Mover izquierda"
                    >
                      <ArrowUp className="h-3.5 w-3.5 -rotate-90" />
                    </button>
                    <button
                      onClick={() => onMoveColumn(board.id, col.id, 1)}
                      disabled={idx === board.columns.length - 1}
                      className="rounded border p-1 disabled:opacity-25 hover:bg-white/10"
                      style={{ borderColor: 'var(--border-subtle)' }}
                      title="Mover derecha"
                    >
                      <ArrowDown className="h-3.5 w-3.5 -rotate-90" />
                    </button>
                  </div>

                  <input
                    type="text"
                    value={col.title}
                    onChange={(e) => onUpdateColumn(board.id, col.id, { title: e.target.value })}
                    className="min-w-[160px] flex-1 rounded-lg border bg-transparent px-2.5 py-1 text-xs font-semibold outline-none focus:border-indigo-500"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  />

                  <select
                    value={col.stage}
                    onChange={(e) => onUpdateColumn(board.id, col.id, { stage: e.target.value as ColumnStage })}
                    className="rounded-lg border px-2 py-1 text-xs outline-none"
                    style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
                  >
                    <option value="backlog">Backlog / Opciones</option>
                    <option value="active">Activa (WIP)</option>
                    <option value="done">Completado</option>
                  </select>

                  <input
                    type="number"
                    min={0}
                    placeholder="WIP ∞"
                    value={col.wipLimit ?? ''}
                    onChange={(e) =>
                      onUpdateColumn(board.id, col.id, {
                        wipLimit: e.target.value === '' ? null : Math.max(0, Number(e.target.value)),
                      })
                    }
                    className="w-20 rounded-lg border bg-transparent px-2 py-1 font-mono-id text-xs outline-none"
                    style={{ borderColor: 'var(--border-subtle)' }}
                    title="Límite WIP (vacío = ilimitado)"
                  />

                  <button
                    onClick={() => onDeleteColumn(board.id, col.id)}
                    disabled={board.columns.length <= 2}
                    className="rounded p-1 text-red-400 opacity-60 hover:bg-red-500/15 hover:opacity-100 disabled:opacity-20"
                    title="Eliminar columna"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-4 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                  <label className="inline-flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={col.splitDoingDone}
                      onChange={(e) => onUpdateColumn(board.id, col.id, { splitDoingDone: e.target.checked })}
                      className="accent-indigo-500"
                    />
                    Dividir en Doing / Done
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={Boolean(col.isCommitmentPoint)}
                      onChange={(e) => onUpdateColumn(board.id, col.id, { isCommitmentPoint: e.target.checked })}
                      className="accent-indigo-500"
                    />
                    Punto de Compromiso
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={Boolean(col.isDeliveryPoint)}
                      onChange={(e) => onUpdateColumn(board.id, col.id, { isDeliveryPoint: e.target.checked })}
                      className="accent-emerald-500"
                    />
                    Punto de Entrega
                  </label>
                </div>

                <input
                  type="text"
                  value={col.policy}
                  onChange={(e) => onUpdateColumn(board.id, col.id, { policy: e.target.value })}
                  placeholder="Política explícita (criterio de entrada / salida DoR o DoD)…"
                  className="mt-2 w-full rounded-lg border bg-transparent px-2.5 py-1.5 text-[11px] outline-none focus:border-indigo-500"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                />
              </div>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <input
              type="text"
              value={newColTitle}
              onChange={(e) => setNewColTitle(e.target.value)}
              placeholder="Nueva columna…"
              className="flex-1 rounded-lg border bg-transparent px-3 py-1.5 text-xs outline-none focus:border-indigo-500"
              style={{ borderColor: 'var(--border-subtle)' }}
            />
            <select
              value={newColStage}
              onChange={(e) => setNewColStage(e.target.value as ColumnStage)}
              className="rounded-lg border px-2.5 py-1.5 text-xs outline-none"
              style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-canvas)' }}
            >
              <option value="backlog">Backlog</option>
              <option value="active">Activa</option>
              <option value="done">Completado</option>
            </select>
            <button
              onClick={() => {
                if (!newColTitle.trim()) return;
                onAddColumn(board.id, {
                  title: newColTitle.trim(),
                  stage: newColStage,
                  wipLimit: newColStage === 'active' ? 4 : null,
                  splitDoingDone: false,
                  policy: '',
                });
                setNewColTitle('');
              }}
              className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Plus className="h-3.5 w-3.5" /> Añadir columna
            </button>
          </div>
        </section>

        {/* Local Persistence, Exports & Backups */}
        <section
          className="rounded-2xl border p-5"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="mb-3 flex items-center gap-2">
            <Database className="h-5 w-5 text-emerald-400" />
            <h3 className="text-base font-semibold">Datos Locales, Exportación y Respaldos</h3>
          </div>
          <p className="mb-4 text-xs" style={{ color: 'var(--text-muted)' }}>
            {serverAvailable
              ? `Persistencia atómica en disco activa en: ${dbPath || 'data/cadencia-db.json'}`
              : 'Modo navegador (localStorage). Inicia con Iniciar-Cadencia.bat para habilitar persistencia atómica en disco.'}
          </p>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={exportJson}
              className="flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium hover:bg-black/5 dark:hover:bg-white/[0.05]"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <Download className="h-3.5 w-3.5" /> Exportar JSON completo
            </button>
            <button
              onClick={exportCsv}
              className="flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium hover:bg-black/5 dark:hover:bg-white/[0.05]"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <Download className="h-3.5 w-3.5" /> Exportar CSV del tablero
            </button>
            <label
              className="flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium hover:bg-black/5 dark:hover:bg-white/[0.05]"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <Upload className="h-3.5 w-3.5" /> Importar JSON
              <input type="file" accept=".json" className="hidden" onChange={handleImportFile} />
            </label>
            {serverAvailable && (
              <button
                onClick={triggerManualBackup}
                className="flex items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-400 hover:bg-emerald-500/20"
              >
                <HardDriveDownload className="h-3.5 w-3.5" /> Crear snapshot ahora
              </button>
            )}
          </div>

          {backups.length > 0 && (
            <div className="mt-4">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
                Snapshots en disco ({backups.length})
              </div>
              <div className="max-h-36 space-y-1 overflow-y-auto custom-scroll">
                {backups.map((b) => (
                  <div
                    key={b.name}
                    className="flex items-center justify-between rounded-lg border px-3 py-1.5 text-xs"
                    style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-column-inner)' }}
                  >
                    <span className="font-mono-id truncate">{b.name}</span>
                    <button
                      onClick={() => restoreBackup(b.name)}
                      className="shrink-0 text-[11px] font-medium text-indigo-400 hover:underline"
                    >
                      Restaurar
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-5 flex flex-wrap gap-2 border-t pt-4" style={{ borderColor: 'var(--border-subtle)' }}>
            <button
              onClick={onResetDemo}
              className="flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-black/5 dark:hover:bg-white/[0.05]"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            >
              <RotateCcw className="h-3.5 w-3.5" /> Restaurar datos demo
            </button>
            <button
              onClick={onStartBlank}
              className="flex items-center gap-1.5 rounded-lg border border-amber-500/30 px-3 py-1.5 text-xs font-medium text-amber-400 hover:bg-amber-500/10"
            >
              Empezar espacio limpio
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
