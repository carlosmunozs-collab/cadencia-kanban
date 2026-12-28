import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Columns3,
  Footprints,
  List,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
  Target,
} from 'lucide-react';
import { ActiveView, Board, Card } from '../types';

interface CommandPaletteProps {
  open: boolean;
  boards: Board[];
  cards: Card[];
  theme: 'dark' | 'light';
  onClose: () => void;
  onSelectBoard: (id: string) => void;
  onSelectView: (v: ActiveView) => void;
  onSelectCard: (card: Card) => void;
  onQuickCreate: () => void;
  onNewBoard: () => void;
  onToggleTheme: () => void;
  onStartWalk: () => void;
}

interface PaletteItem {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon: React.ComponentType<{ className?: string }>;
  action: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  boards,
  cards,
  theme,
  onClose,
  onSelectBoard,
  onSelectView,
  onSelectCard,
  onQuickCreate,
  onNewBoard,
  onToggleTheme,
  onStartWalk,
}) => {
  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);

  useEffect(() => {
    if (open) {
      setQuery('');
      setCursor(0);
    }
  }, [open]);

  const items: PaletteItem[] = useMemo(() => {
    const base: PaletteItem[] = [
      { id: 'act-new-card', group: 'Acciones', label: 'Nueva tarjeta rápida', hint: 'C', icon: Plus, action: onQuickCreate },
      { id: 'act-walk', group: 'Acciones', label: 'Iniciar Daily Walk (derecha → izquierda)', icon: Footprints, action: onStartWalk },
      { id: 'act-new-board', group: 'Acciones', label: 'Crear tablero desde plantilla de industria', icon: Columns3, action: onNewBoard },
      { id: 'act-theme', group: 'Acciones', label: theme === 'dark' ? 'Cambiar a tema claro (Paper)' : 'Cambiar a tema oscuro (Obsidian)', icon: theme === 'dark' ? Sun : Moon, action: onToggleTheme },
      { id: 'vw-board', group: 'Vistas', label: 'Ir a Tablero Kanban', icon: Columns3, action: () => onSelectView('board') },
      { id: 'vw-list', group: 'Vistas', label: 'Ir a Vista Lista', icon: List, action: () => onSelectView('list') },
      { id: 'vw-analytics', group: 'Vistas', label: 'Ir a Métricas, SLE & Monte Carlo', icon: BarChart3, action: () => onSelectView('analytics') },
      { id: 'vw-portfolio', group: 'Vistas', label: 'Ir a Portafolio Ejecutivo (FL3)', icon: Target, action: () => onSelectView('portfolio') },
      { id: 'vw-settings', group: 'Vistas', label: 'Ir a Políticas & Ajustes', icon: Settings, action: () => onSelectView('settings') },
      ...boards.map((b) => ({
        id: `brd-${b.id}`,
        group: 'Tableros',
        label: `Abrir ${b.name}`,
        hint: `FL${b.flightLevel} · ${b.prefix}`,
        icon: Columns3,
        action: () => {
          onSelectBoard(b.id);
          onSelectView('board');
        },
      })),
    ];

    const q = query.trim().toLowerCase();
    const cardHits: PaletteItem[] = q
      ? cards
          .filter(
            (c) =>
              c.title.toLowerCase().includes(q) ||
              c.code.toLowerCase().includes(q) ||
              c.tags.some((t) => t.includes(q))
          )
          .slice(0, 6)
          .map((c) => ({
            id: `crd-${c.id}`,
            group: 'Tarjetas',
            label: `${c.code} · ${c.title}`,
            icon: Search,
            action: () => {
              onSelectBoard(c.boardId);
              onSelectView('board');
              onSelectCard(c);
            },
          }))
      : [];

    const filteredBase = q
      ? base.filter((it) => it.label.toLowerCase().includes(q) || it.group.toLowerCase().includes(q))
      : base;

    return [...cardHits, ...filteredBase];
  }, [query, boards, cards, theme, onSelectBoard, onSelectView, onSelectCard, onQuickCreate, onNewBoard, onToggleTheme, onStartWalk]);

  if (!open) return null;

  const exec = (item?: PaletteItem) => {
    if (!item) return;
    item.action();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]" role="dialog" aria-modal="true" aria-label="Paleta de comandos">
      <div className="fixed inset-0 bg-black/50 backdrop-blur-[2px]" onClick={onClose} />
      <div
        className="elevated-surface animate-modal-in relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border"
        style={{ borderColor: 'var(--border-strong)' }}
      >
        <div className="flex items-center gap-2.5 border-b px-4 py-3" style={{ borderColor: 'var(--border-subtle)' }}>
          <Search className="h-4 w-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setCursor(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setCursor((c) => Math.min(items.length - 1, c + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setCursor((c) => Math.max(0, c - 1));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                exec(items[cursor]);
              } else if (e.key === 'Escape') {
                onClose();
              }
            }}
            placeholder="Escribe un comando, tablero o busca una tarjeta…"
            className="flex-1 bg-transparent text-sm outline-none"
            style={{ color: 'var(--text-primary)' }}
          />
          <kbd className="rounded px-1.5 py-0.5 font-mono-id text-[10px]" style={{ backgroundColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
            ESC
          </kbd>
        </div>

        <div className="custom-scroll max-h-80 overflow-y-auto p-1.5">
          {items.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
              Sin resultados para «{query}»
            </div>
          ) : (
            items.map((item, idx) => {
              const Icon = item.icon;
              const active = idx === cursor;
              return (
                <button
                  key={item.id}
                  onMouseEnter={() => setCursor(idx)}
                  onClick={() => exec(item)}
                  className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-xs transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                    color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                  }}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0 opacity-75" />
                    <span className="truncate font-medium">{item.label}</span>
                  </span>
                  <span className="shrink-0 font-mono-id text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    {item.hint || item.group}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
