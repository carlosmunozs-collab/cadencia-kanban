import React from 'react';
import {
  AlertOctagon,
  BarChart3,
  Command,
  Columns3,
  Footprints,
  List,
  PanelLeft,
  Plus,
  Redo2,
  Search,
  Undo2,
  X,
} from 'lucide-react';
import { ActiveView, Board, Member, ServiceClass, SERVICE_CLASS_META, SwimlaneMode } from '../types';

interface TopBarProps {
  board: Board;
  activeView: ActiveView;
  members: Member[];
  search: string;
  filterServiceClass: ServiceClass | 'all';
  filterAssignee: string | 'all';
  filterBlockedOnly: boolean;
  swimlane: SwimlaneMode;
  walkActive: boolean;
  canUndo: boolean;
  canRedo: boolean;
  wipCount: number;
  blockedCount: number;
  sle85: number;
  onToggleSidebar: () => void;
  onSelectView: (v: ActiveView) => void;
  onSearchChange: (v: string) => void;
  onFilterServiceClass: (v: ServiceClass | 'all') => void;
  onFilterAssignee: (v: string | 'all') => void;
  onToggleBlockedOnly: () => void;
  onSwimlaneChange: (v: SwimlaneMode) => void;
  onToggleWalk: () => void;
  onOpenPalette: () => void;
  onQuickCreate: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onClearFilters: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  board,
  activeView,
  members,
  search,
  filterServiceClass,
  filterAssignee,
  filterBlockedOnly,
  swimlane,
  walkActive,
  canUndo,
  canRedo,
  wipCount,
  blockedCount,
  sle85,
  onToggleSidebar,
  onSelectView,
  onSearchChange,
  onFilterServiceClass,
  onFilterAssignee,
  onToggleBlockedOnly,
  onSwimlaneChange,
  onToggleWalk,
  onOpenPalette,
  onQuickCreate,
  onUndo,
  onRedo,
  onClearFilters,
}) => {
  const hasFilters = Boolean(search.trim() || filterServiceClass !== 'all' || filterAssignee !== 'all' || filterBlockedOnly);

  return (
    <header
      className="shrink-0 border-b"
      style={{
        backgroundColor: 'var(--bg-canvas)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Row 1: Identity + Primary Views + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-3">
          <button
            onClick={onToggleSidebar}
            className="flex h-8 w-8 items-center justify-center rounded-lg border transition-colors hover:bg-black/5 dark:hover:bg-white/[0.05]"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            title="Mostrar/ocultar barra lateral"
            aria-label="Mostrar u ocultar barra lateral"
          >
            <PanelLeft className="h-4 w-4" />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 shrink-0 rounded-[4px]" style={{ backgroundColor: board.accent }} />
              <h1 className="truncate text-[15px] font-semibold tracking-tight">
                {activeView === 'portfolio' ? 'Portafolio Estratégico (FL3)' : board.name}
              </h1>
              {activeView !== 'portfolio' && (
                <span
                  className="hidden sm:inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
                  style={{ backgroundColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
                >
                  FL{board.flightLevel} · {board.industry}
                </span>
              )}
            </div>
            {activeView !== 'portfolio' && (
              <div className="mt-0.5 flex items-center gap-3 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                <span className="tabular-nums">WIP: <strong style={{ color: 'var(--text-secondary)' }}>{wipCount}</strong></span>
                <span className="tabular-nums">
                  SLE p85:{' '}
                  <strong style={{ color: 'var(--text-secondary)' }}>
                    {sle85 > 0 ? `${sle85.toFixed(1).replace(/\.0$/, '')}d` : '—'}
                  </strong>
                </span>
                {blockedCount > 0 && (
                  <span className="inline-flex items-center gap-1 font-medium text-red-400 tabular-nums">
                    <AlertOctagon className="h-3 w-3" /> {blockedCount} bloqueada{blockedCount > 1 ? 's' : ''}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Center view tabs */}
        {activeView !== 'portfolio' && (
          <nav
            className="flex items-center gap-0.5 rounded-xl border p-0.5"
            style={{ backgroundColor: 'var(--bg-sidebar)', borderColor: 'var(--border-subtle)' }}
            aria-label="Vistas del tablero"
          >
            {(
              [
                { id: 'board', label: 'Tablero', icon: Columns3 },
                { id: 'list', label: 'Lista', icon: List },
                { id: 'analytics', label: 'Analítica', icon: BarChart3 },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const active = activeView === id;
              return (
                <button
                  key={id}
                  onClick={() => onSelectView(id)}
                  className="flex items-center gap-1.5 rounded-[9px] px-3 py-1.5 text-xs font-medium transition-all"
                  style={{
                    backgroundColor: active ? 'var(--bg-surface)' : 'transparent',
                    color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                    boxShadow: active ? 'var(--shadow-card)' : 'none',
                  }}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>
        )}

        {/* Right actions */}
        <div className="flex items-center gap-1.5">
          <div className="hidden md:flex items-center">
            <button
              onClick={onUndo}
              disabled={!canUndo}
              title="Deshacer (Ctrl+Z)"
              aria-label="Deshacer"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-xs transition-colors hover:bg-black/5 disabled:opacity-30 dark:hover:bg-white/[0.06]"
              style={{ color: 'var(--text-secondary)' }}
            >
              <Undo2 className="h-4 w-4" />
            </button>
            <button
              onClick={onRedo}
              disabled={!canRedo}
              title="Rehacer (Ctrl+Y)"
              aria-label="Rehacer"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-xs transition-colors hover:bg-black/5 disabled:opacity-30 dark:hover:bg-white/[0.06]"
              style={{ color: 'var(--text-secondary)' }}
            >
              <Redo2 className="h-4 w-4" />
            </button>
          </div>

          <button
            onClick={onOpenPalette}
            className="hidden sm:flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition-colors hover:bg-black/5 dark:hover:bg-white/[0.05]"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
            title="Paleta de comandos (Ctrl+K)"
          >
            <Command className="h-3.5 w-3.5" />
            <span>Comandos</span>
            <kbd
              className="rounded px-1.5 py-0.5 font-mono-id text-[10px]"
              style={{ backgroundColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            >
              ⌘K
            </kbd>
          </button>

          {activeView === 'board' && (
            <button
              onClick={onToggleWalk}
              className="flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-all"
              style={{
                borderColor: walkActive ? 'var(--accent)' : 'var(--border-subtle)',
                backgroundColor: walkActive ? 'var(--accent-soft)' : 'transparent',
                color: walkActive ? 'var(--accent-text)' : 'var(--text-secondary)',
              }}
              title="Reunión diaria: recorrer de derecha a izquierda"
            >
              <Footprints className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Daily Walk</span>
            </button>
          )}

          {activeView !== 'portfolio' && (
            <button
              onClick={onQuickCreate}
              className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-transform active:scale-[0.98]"
              style={{ backgroundColor: 'var(--accent)' }}
              title="Nueva tarjeta (C)"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
              <span>Nueva</span>
            </button>
          )}
        </div>
      </div>

      {/* Row 2: Filters & Swimlanes (Board & List views) */}
      {(activeView === 'board' || activeView === 'list') && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-column-inner)' }}
        >
          <div className="flex flex-wrap items-center gap-2">
            {/* Search input */}
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
              <input
                id="cadencia-search"
                type="text"
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Buscar título, ID, #tag…"
                className="h-7 w-48 sm:w-60 rounded-lg border bg-transparent pl-8 pr-6 text-xs outline-none transition-colors focus:border-indigo-500"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              />
              {search && (
                <button
                  onClick={() => onSearchChange('')}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 hover:bg-white/10"
                  aria-label="Limpiar búsqueda"
                >
                  <X className="h-3 w-3" style={{ color: 'var(--text-muted)' }} />
                </button>
              )}
            </div>

            {/* Service Class filter */}
            <select
              value={filterServiceClass}
              onChange={(e) => onFilterServiceClass(e.target.value as ServiceClass | 'all')}
              className="h-7 rounded-lg border bg-transparent px-2 text-xs outline-none focus:border-indigo-500"
              style={{
                borderColor: 'var(--border-subtle)',
                color: filterServiceClass === 'all' ? 'var(--text-secondary)' : 'var(--text-primary)',
                backgroundColor: 'var(--bg-surface)',
              }}
              aria-label="Filtrar por clase de servicio"
            >
              <option value="all">Clase: Todas</option>
              {(Object.keys(SERVICE_CLASS_META) as ServiceClass[]).map((sc) => (
                <option key={sc} value={sc}>
                  {SERVICE_CLASS_META[sc].short}
                </option>
              ))}
            </select>

            {/* Assignee filter */}
            <select
              value={filterAssignee}
              onChange={(e) => onFilterAssignee(e.target.value)}
              className="h-7 rounded-lg border px-2 text-xs outline-none focus:border-indigo-500"
              style={{
                borderColor: 'var(--border-subtle)',
                color: filterAssignee === 'all' ? 'var(--text-secondary)' : 'var(--text-primary)',
                backgroundColor: 'var(--bg-surface)',
              }}
              aria-label="Filtrar por responsable"
            >
              <option value="all">Persona: Todas</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>

            {/* Blocked toggle */}
            <button
              onClick={onToggleBlockedOnly}
              className="flex h-7 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors"
              style={{
                borderColor: filterBlockedOnly ? 'rgba(239,68,68,0.5)' : 'var(--border-subtle)',
                backgroundColor: filterBlockedOnly ? 'rgba(239,68,68,0.14)' : 'transparent',
                color: filterBlockedOnly ? '#f87171' : 'var(--text-secondary)',
              }}
            >
              <AlertOctagon className="h-3.5 w-3.5" />
              Solo bloqueadas
            </button>

            {hasFilters && (
              <button
                onClick={onClearFilters}
                className="text-xs font-medium text-indigo-400 hover:underline"
              >
                Limpiar filtros
              </button>
            )}
          </div>

          {activeView === 'board' && (
            <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
              <span className="hidden sm:inline">Carriles:</span>
              <select
                value={swimlane}
                onChange={(e) => onSwimlaneChange(e.target.value as SwimlaneMode)}
                className="h-7 rounded-lg border px-2 text-xs outline-none focus:border-indigo-500"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                  backgroundColor: 'var(--bg-surface)',
                }}
                aria-label="Agrupar por carriles horizontales"
              >
                <option value="none">Vista plana</option>
                <option value="service_class">Clase de Servicio</option>
                <option value="assignee">Responsable</option>
                <option value="tag">Etiqueta principal</option>
              </select>
            </div>
          )}
        </div>
      )}
    </header>
  );
};
