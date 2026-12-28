import React from 'react';
import {
  Activity,
  BarChart3,
  Cloud,
  Columns3,
  Compass,
  HardDrive,
  Layers,
  LogOut,
  Moon,
  Plus,
  Rows3,
  Settings,
  Sun,
  Target,
  WifiOff,
} from 'lucide-react';
import { ActiveView, Board, DensityMode, ThemeMode } from '../types';
import { SyncStatus } from '../store/useStore';

interface SidebarProps {
  boards: Board[];
  activeBoardId: string;
  activeView: ActiveView;
  theme: ThemeMode;
  density: DensityMode;
  syncStatus: SyncStatus;
  userEmail?: string | null;
  onSignOut?: () => void;
  cardCounts: Record<string, { wip: number; blocked: number }>;
  onSelectBoard: (id: string) => void;
  onSelectView: (view: ActiveView) => void;
  onNewBoard: () => void;
  onToggleTheme: () => void;
  onToggleDensity: () => void;
  collapsed: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({
  boards,
  activeBoardId,
  activeView,
  theme,
  density,
  syncStatus,
  userEmail,
  onSignOut,
  cardCounts,
  onSelectBoard,
  onSelectView,
  onNewBoard,
  onToggleTheme,
  onToggleDensity,
  collapsed,
}) => {
  const fl1Boards = boards.filter((b) => b.flightLevel === 1);
  const fl2Boards = boards.filter((b) => b.flightLevel === 2);

  if (collapsed) return null;

  return (
    <aside
      className="flex h-full w-64 shrink-0 flex-col border-r select-none"
      style={{
        backgroundColor: 'var(--bg-sidebar)',
        borderColor: 'var(--border-subtle)',
      }}
      aria-label="Navegación principal"
    >
      {/* Brand header */}
      <div className="flex items-center justify-between px-4 py-4">
        <div className="flex items-center gap-2.5">
          <div
            className="flex h-8 w-8 items-center justify-center rounded-xl text-white shadow-sm"
            style={{
              background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 55%, #06b6d4 100%)',
            }}
          >
            <Layers className="h-4 w-4" strokeWidth={2.2} />
          </div>
          <div>
            <div className="text-sm font-semibold tracking-tight leading-none">Cadencia</div>
            <div className="mt-1 text-[10px] font-medium uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Flow OS · Local
            </div>
          </div>
        </div>
        <button
          onClick={onNewBoard}
          title="Nuevo tablero desde plantilla"
          aria-label="Crear nuevo tablero"
          className="flex h-7 w-7 items-center justify-center rounded-lg border transition-colors hover:bg-white/10"
          style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      <div className="custom-scroll flex-1 overflow-y-auto px-2.5 pb-4">
        {/* Flight Level 3: Strategic Portfolio */}
        <div className="mb-4">
          <div className="mb-1.5 flex items-center gap-1.5 px-2 text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            <Compass className="h-3 w-3" />
            <span>Flight Level 3 · Estrategia</span>
          </div>
          <button
            onClick={() => onSelectView('portfolio')}
            className={`group flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-[13px] font-medium transition-all ${
              activeView === 'portfolio' ? 'shadow-sm' : 'hover:bg-black/5 dark:hover:bg-white/[0.04]'
            }`}
            style={{
              backgroundColor: activeView === 'portfolio' ? 'var(--accent-soft)' : 'transparent',
              color: activeView === 'portfolio' ? 'var(--accent-text)' : 'var(--text-secondary)',
            }}
          >
            <span className="flex items-center gap-2.5 truncate">
              <Target className="h-4 w-4 shrink-0" />
              Portafolio Ejecutivo
            </span>
            <span className="rounded px-1.5 py-0.5 text-[10px] font-mono-id opacity-75" style={{ backgroundColor: 'var(--border-subtle)' }}>
              FL3
            </span>
          </button>
        </div>

        {/* Flight Level 2: Coordination / Value Stream */}
        {fl2Boards.length > 0 && (
          <div className="mb-4">
            <div className="mb-1.5 flex items-center gap-1.5 px-2 text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              <Activity className="h-3 w-3" />
              <span>Flight Level 2 · Flujo de Valor</span>
            </div>
            <div className="space-y-0.5">
              {fl2Boards.map((board) => {
                const isActive = board.id === activeBoardId && activeView !== 'portfolio';
                const counts = cardCounts[board.id] || { wip: 0, blocked: 0 };
                return (
                  <button
                    key={board.id}
                    onClick={() => {
                      onSelectBoard(board.id);
                      if (activeView === 'portfolio') onSelectView('board');
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-[13px] font-medium transition-all ${
                      isActive ? '' : 'hover:bg-black/5 dark:hover:bg-white/[0.04]'
                    }`}
                    style={{
                      backgroundColor: isActive ? 'var(--accent-soft)' : 'transparent',
                      color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
                    }}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: board.accent }} />
                      <span className="truncate">{board.name}</span>
                    </span>
                    <span className="font-mono-id text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                      {counts.wip}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Flight Level 1: Operational Boards */}
        <div className="mb-4">
          <div className="mb-1.5 flex items-center justify-between px-2 text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            <span className="flex items-center gap-1.5">
              <Columns3 className="h-3 w-3" />
              <span>Flight Level 1 · Equipos</span>
            </span>
            <span className="font-mono-id">{fl1Boards.length}</span>
          </div>
          <div className="space-y-0.5">
            {fl1Boards.map((board) => {
              const isActive = board.id === activeBoardId && activeView !== 'portfolio';
              const counts = cardCounts[board.id] || { wip: 0, blocked: 0 };
              return (
                <button
                  key={board.id}
                  onClick={() => {
                    onSelectBoard(board.id);
                    if (activeView === 'portfolio') onSelectView('board');
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-[13px] font-medium transition-all ${
                    isActive ? '' : 'hover:bg-black/5 dark:hover:bg-white/[0.04]'
                  }`}
                  style={{
                    backgroundColor: isActive ? 'var(--accent-soft)' : 'transparent',
                    color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
                  }}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-[4px]" style={{ backgroundColor: board.accent }} />
                    <span className="truncate">{board.name}</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    {counts.blocked > 0 && (
                      <span
                        title={`${counts.blocked} bloqueada(s)`}
                        className="h-1.5 w-1.5 rounded-full bg-red-500"
                      />
                    )}
                    <span className="font-mono-id text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                      {counts.wip}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Workspace Views */}
        <div>
          <div className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
            Herramientas del Tablero
          </div>
          <div className="space-y-0.5">
            {(
              [
                { id: 'analytics', label: 'Métricas & Monte Carlo', icon: BarChart3 },
                { id: 'settings', label: 'Políticas & Ajustes', icon: Settings },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => onSelectView(id)}
                className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium transition-all ${
                  activeView === id ? '' : 'hover:bg-black/5 dark:hover:bg-white/[0.04]'
                }`}
                style={{
                  backgroundColor: activeView === id ? 'var(--accent-soft)' : 'transparent',
                  color: activeView === id ? 'var(--accent-text)' : 'var(--text-secondary)',
                }}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Footer: controls + local disk status */}
      <div className="border-t p-3 space-y-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            onClick={onToggleTheme}
            className="flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-colors hover:bg-black/5 dark:hover:bg-white/[0.04]"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            title="Cambiar tema Obsidian / Paper"
          >
            {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            {theme === 'dark' ? 'Claro' : 'Oscuro'}
          </button>
          <button
            onClick={onToggleDensity}
            className="flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-colors hover:bg-black/5 dark:hover:bg-white/[0.04]"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            title="Cambiar densidad de tarjetas"
          >
            <Rows3 className="h-3.5 w-3.5" />
            {density === 'compact' ? 'Compacta' : 'Cómoda'}
          </button>
        </div>

        <div
          className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-[11px]"
          style={{ backgroundColor: 'var(--bg-column-inner)', color: 'var(--text-muted)' }}
        >
          <div className="flex min-w-0 items-center gap-2">
            {syncStatus === 'cloud-saved' || syncStatus === 'cloud-saving' ? (
              <>
                <Cloud
                  className={`h-3.5 w-3.5 shrink-0 ${
                    syncStatus === 'cloud-saved' ? 'text-emerald-400' : 'text-indigo-400 animate-pulse'
                  }`}
                />
                <span className="truncate">
                  {syncStatus === 'cloud-saved' ? (userEmail || 'Supabase sincronizado') : 'Guardando en la nube…'}
                </span>
              </>
            ) : syncStatus === 'local-only' ? (
              <>
                <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                <span className="truncate">Guardado en navegador</span>
              </>
            ) : (
              <>
                <HardDrive
                  className={`h-3.5 w-3.5 shrink-0 ${
                    syncStatus === 'disk-saved'
                      ? 'text-emerald-400'
                      : syncStatus === 'disk-saving'
                      ? 'text-indigo-400 animate-pulse'
                      : 'text-red-400'
                  }`}
                />
                <span className="truncate">
                  {syncStatus === 'disk-saved'
                    ? 'Disco local sincronizado'
                    : syncStatus === 'disk-saving'
                    ? 'Guardando en disco…'
                    : syncStatus === 'error'
                    ? 'Error al guardar'
                    : 'Conectando…'}
                </span>
              </>
            )}
          </div>
          {onSignOut && userEmail && (
            <button
              onClick={onSignOut}
              title="Cerrar sesión"
              aria-label="Cerrar sesión"
              className="shrink-0 rounded p-0.5 hover:bg-white/10 hover:text-red-400"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </aside>
  );
};
