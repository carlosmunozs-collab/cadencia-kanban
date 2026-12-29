import React, { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { ActiveView, Card, ServiceClass, SwimlaneMode } from './types';
import { useCadenciaStore } from './store/useStore';
import { computeBoardMetrics, getCardAgeDays } from './utils/metrics';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { KanbanBoard } from './components/KanbanBoard';
import { CardInspector } from './components/CardInspector';
import { ListView } from './components/ListView';
import { AnalyticsView } from './components/AnalyticsView';
import { PortfolioView } from './components/PortfolioView';
import { SettingsView } from './components/SettingsView';
import { CommandPalette } from './components/CommandPalette';
import { NewBoardModal } from './components/NewBoardModal';
import { QuickCreateModal } from './components/QuickCreateModal';
import { WalkTheBoardBar } from './components/WalkTheBoardBar';
import { AuthScreen } from './components/AuthScreen';
import { BoardChat } from './components/BoardChat';

export default function App() {
  const store = useCadenciaStore();
  const { state } = store;

  const [activeView, setActiveView] = useState<ActiveView>('board');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [newBoardOpen, setNewBoardOpen] = useState(false);
  const [quickCreateOpen, setQuickCreateOpen] = useState(false);

  // Filters & Swimlanes
  const [search, setSearch] = useState('');
  const [filterSC, setFilterSC] = useState<ServiceClass | 'all'>('all');
  const [filterAssignee, setFilterAssignee] = useState<string | 'all'>('all');
  const [filterBlockedOnly, setFilterBlockedOnly] = useState(false);
  const [swimlane, setSwimlane] = useState<SwimlaneMode>('none');

  // Walk the Board (Right -> Left Daily Standup)
  const [walkActive, setWalkActive] = useState(false);
  const [walkStep, setWalkStep] = useState(0);

  const activeBoard = useMemo(
    () => state.boards.find((b) => b.id === state.activeBoardId) || state.boards[0],
    [state.boards, state.activeBoardId]
  );

  const walkColumns = useMemo(
    () => [...activeBoard.columns].reverse().filter((c) => c.stage !== 'backlog' || c.isCommitmentPoint),
    [activeBoard.columns]
  );

  const allBoardCards = useMemo(
    () => state.cards.filter((c) => c.boardId === activeBoard.id),
    [state.cards, activeBoard.id]
  );

  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allBoardCards.filter((c) => {
      if (filterSC !== 'all' && c.serviceClass !== filterSC) return false;
      if (filterAssignee !== 'all' && c.assigneeId !== filterAssignee) return false;
      if (filterBlockedOnly && !c.blocked) return false;
      if (q) {
        const hit =
          c.title.toLowerCase().includes(q) ||
          c.code.toLowerCase().includes(q) ||
          c.description.toLowerCase().includes(q) ||
          c.tags.some((t) => t.toLowerCase().includes(q));
        if (!hit) return false;
      }
      return true;
    });
  }, [allBoardCards, search, filterSC, filterAssignee, filterBlockedOnly]);

  const metrics = useMemo(() => computeBoardMetrics(activeBoard, state.cards), [activeBoard, state.cards]);

  const boardCounts = useMemo(() => {
    const out: Record<string, { wip: number; blocked: number }> = {};
    for (const b of state.boards) {
      const activeIds = new Set(b.columns.filter((c) => c.stage === 'active').map((c) => c.id));
      const bCards = state.cards.filter((c) => c.boardId === b.id && activeIds.has(c.columnId));
      out[b.id] = { wip: bCards.length, blocked: bCards.filter((c) => c.blocked).length };
    }
    return out;
  }, [state.boards, state.cards]);

  const selectedCard = useMemo(
    () => (selectedCardId ? state.cards.find((c) => c.id === selectedCardId) || null : null),
    [selectedCardId, state.cards]
  );

  // Reset walk step when switching boards
  useEffect(() => {
    setWalkActive(false);
    setWalkStep(0);
  }, [activeBoard.id]);

  // Global keyboard shortcuts (Ctrl+K, C, F, Ctrl+Z, Ctrl+Y, Esc)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !isTyping) {
        e.preventDefault();
        if (e.shiftKey) store.redo();
        else store.undo();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y' && !isTyping) {
        e.preventDefault();
        store.redo();
        return;
      }

      if (e.key === 'Escape') {
        if (paletteOpen) setPaletteOpen(false);
        else if (quickCreateOpen) setQuickCreateOpen(false);
        else if (newBoardOpen) setNewBoardOpen(false);
        else if (selectedCardId) setSelectedCardId(null);
        else if (walkActive) setWalkActive(false);
        return;
      }

      if (isTyping || e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key.toLowerCase() === 'c') {
        e.preventDefault();
        setQuickCreateOpen(true);
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        document.getElementById('cadencia-search')?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [paletteOpen, quickCreateOpen, newBoardOpen, selectedCardId, walkActive, store]);

  const walkColumn = walkActive ? walkColumns[walkStep] || null : null;
  const walkStats = useMemo(() => {
    if (!walkColumn) return { blocked: 0, risk: 0 };
    const inCol = allBoardCards.filter((c) => c.columnId === walkColumn.id);
    return {
      blocked: inCol.filter((c) => c.blocked).length,
      risk: inCol.filter((c) => !c.completedAt && Boolean(c.committedAt) && metrics.sle85 > 0 && getCardAgeDays(c) >= metrics.sle85 * 0.85).length,
    };
  }, [walkColumn, allBoardCards, metrics.sle85]);

  const handleSelectCard = (card: Card) => setSelectedCardId(card.id);

  // Cloud mode: show Auth screen when Supabase is configured and user is signed out
  if (store.isSupabaseConfigured && !store.authReady) {
    return (
      <div className="flex h-screen w-screen items-center justify-center text-sm" style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-muted)' }}>
        Cargando Cadencia…
      </div>
    );
  }

  if (store.isSupabaseConfigured && !store.authUser && !store.localDemoBypass) {
    return <AuthScreen onContinueLocalDemo={() => store.setLocalDemoBypass(true)} />;
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden" style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}>
      <Sidebar
        boards={state.boards}
        activeBoardId={activeBoard.id}
        activeView={activeView}
        theme={state.settings.theme}
        density={state.settings.density}
        syncStatus={store.syncStatus}
        userEmail={store.authUser?.email ?? null}
        onSignOut={store.authUser ? store.signOut : undefined}
        cardCounts={boardCounts}
        onSelectBoard={store.setActiveBoard}
        onSelectView={setActiveView}
        onNewBoard={() => setNewBoardOpen(true)}
        onToggleTheme={() =>
          store.updateSettings({ theme: state.settings.theme === 'dark' ? 'light' : 'dark' })
        }
        onToggleDensity={() =>
          store.updateSettings({
            density: state.settings.density === 'comfortable' ? 'compact' : 'comfortable',
          })
        }
        collapsed={sidebarCollapsed}
      />

      <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar
          board={activeBoard}
          activeView={activeView}
          members={state.members}
          search={search}
          filterServiceClass={filterSC}
          filterAssignee={filterAssignee}
          filterBlockedOnly={filterBlockedOnly}
          swimlane={swimlane}
          walkActive={walkActive}
          canUndo={store.canUndo}
          canRedo={store.canRedo}
          wipCount={metrics.wipCount}
          blockedCount={metrics.blockedCount}
          sle85={metrics.sle85}
          onToggleSidebar={() => setSidebarCollapsed((v) => !v)}
          onSelectView={setActiveView}
          onSearchChange={setSearch}
          onFilterServiceClass={setFilterSC}
          onFilterAssignee={setFilterAssignee}
          onToggleBlockedOnly={() => setFilterBlockedOnly((v) => !v)}
          onSwimlaneChange={setSwimlane}
          onToggleWalk={() => {
            setWalkActive((v) => !v);
            setWalkStep(0);
          }}
          onOpenPalette={() => setPaletteOpen(true)}
          onQuickCreate={() => setQuickCreateOpen(true)}
          onUndo={store.undo}
          onRedo={store.redo}
          onClearFilters={() => {
            setSearch('');
            setFilterSC('all');
            setFilterAssignee('all');
            setFilterBlockedOnly(false);
          }}
        />

        {activeView === 'board' && walkActive && walkColumns.length > 0 && (
          <WalkTheBoardBar
            columns={walkColumns}
            currentIndex={walkStep}
            riskCount={walkStats.risk}
            blockedCount={walkStats.blocked}
            onPrev={() => setWalkStep((i) => Math.max(0, i - 1))}
            onNext={() => setWalkStep((i) => Math.min(walkColumns.length - 1, i + 1))}
            onClose={() => setWalkActive(false)}
          />
        )}

        {activeView === 'board' && (
          <KanbanBoard
            board={activeBoard}
            cards={filteredCards}
            allBoardCards={allBoardCards}
            members={state.members}
            density={state.settings.density}
            swimlane={swimlane}
            sle85={metrics.sle85}
            selectedCardId={selectedCardId}
            walkColumnId={walkColumn?.id || null}
            onSelectCard={handleSelectCard}
            onMoveCard={(cardId, colId, sub) => store.moveCard(cardId, colId, sub || 'doing')}
            onCreateCard={(input) => store.createCard(input)}
          />
        )}

        {activeView === 'list' && (
          <ListView
            board={activeBoard}
            cards={filteredCards}
            members={state.members}
            sle85={metrics.sle85}
            onSelectCard={handleSelectCard}
            onMoveCard={(cardId, colId, sub) => store.moveCard(cardId, colId, sub || 'doing')}
          />
        )}

        {activeView === 'analytics' && (
          <AnalyticsView
            board={activeBoard}
            metrics={metrics}
            cards={allBoardCards}
            onSelectCard={(id) => setSelectedCardId(id)}
          />
        )}

        {activeView === 'portfolio' && (
          <PortfolioView
            initiatives={state.initiatives}
            boards={state.boards}
            cards={state.cards}
            members={state.members}
            targets={state.settings.portfolioTargets}
            executingWipLimit={state.settings.portfolioExecutingWipLimit}
            onCreate={store.createInitiative}
            onUpdate={store.updateInitiative}
            onDelete={store.deleteInitiative}
            onSelectBoard={(bid) => {
              store.setActiveBoard(bid);
              setActiveView('board');
            }}
          />
        )}

        {activeView === 'settings' && (
          <SettingsView
            board={activeBoard}
            state={state}
            serverAvailable={store.serverAvailable}
            dbPath={store.dbPath}
            onUpdateBoard={store.updateBoard}
            onDeleteBoard={store.deleteBoard}
            onAddColumn={store.addColumn}
            onUpdateColumn={store.updateColumn}
            onMoveColumn={store.moveColumn}
            onDeleteColumn={store.deleteColumn}
            onImportState={store.importState}
            onResetDemo={store.resetToDemo}
            onStartBlank={store.startBlankWorkspace}
            onToast={(text, tone) => store.pushToast({ text, tone })}
          />
        )}
      {store.authUser && (
        <BoardChat boards={state.boards} cards={state.cards} members={state.members} activeBoardId={activeBoard.id} />
      )}
      </main>

      {/* Slide-over Card Inspector */}
      {selectedCard && (
        <CardInspector
          card={selectedCard}
          board={state.boards.find((b) => b.id === selectedCard.boardId) || activeBoard}
          members={state.members}
          initiatives={state.initiatives}
          sle85={metrics.sle85}
          onClose={() => setSelectedCardId(null)}
          onUpdate={store.updateCard}
          onMove={(cardId, colId, sub) => store.moveCard(cardId, colId, sub || 'doing')}
          onDelete={store.deleteCard}
          onAddSubtask={store.addSubtask}
          onToggleSubtask={store.toggleSubtask}
          onDeleteSubtask={store.deleteSubtask}
          onAddComment={store.addComment}
        />
      )}

      {/* Command Palette (Ctrl+K) */}
      <CommandPalette
        open={paletteOpen}
        boards={state.boards}
        cards={state.cards}
        theme={state.settings.theme}
        onClose={() => setPaletteOpen(false)}
        onSelectBoard={store.setActiveBoard}
        onSelectView={setActiveView}
        onSelectCard={handleSelectCard}
        onQuickCreate={() => setQuickCreateOpen(true)}
        onNewBoard={() => setNewBoardOpen(true)}
        onToggleTheme={() =>
          store.updateSettings({ theme: state.settings.theme === 'dark' ? 'light' : 'dark' })
        }
        onStartWalk={() => {
          setActiveView('board');
          setWalkActive(true);
          setWalkStep(0);
        }}
      />

      {/* New Board Modal */}
      <NewBoardModal
        open={newBoardOpen}
        onClose={() => setNewBoardOpen(false)}
        onCreate={(tpl, customName, customPrefix) => {
          store.createBoardFromTemplate(tpl, customName, customPrefix);
          setActiveView('board');
        }}
      />

      {/* Quick Create Modal (C) */}
      <QuickCreateModal
        open={quickCreateOpen}
        board={activeBoard}
        members={state.members}
        onClose={() => setQuickCreateOpen(false)}
        onCreate={(input) => store.createCard(input)}
      />

      {/* Toast stack */}
      <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex flex-col gap-2">
        {store.toasts.map((t) => {
          const border =
            t.tone === 'error'
              ? 'rgba(239,68,68,0.5)'
              : t.tone === 'warning'
              ? 'rgba(245,158,11,0.5)'
              : t.tone === 'success'
              ? 'rgba(16,185,129,0.5)'
              : 'var(--border-strong)';
          return (
            <div
              key={t.id}
              className="elevated-surface pointer-events-auto flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-xs animate-modal-in"
              style={{ borderColor: border }}
            >
              <span>{t.text}</span>
              {t.actionLabel && t.onAction && (
                <button
                  onClick={() => {
                    t.onAction?.();
                    store.dismissToast(t.id);
                  }}
                  className="font-semibold text-indigo-400 hover:underline"
                >
                  {t.actionLabel}
                </button>
              )}
              <button
                onClick={() => store.dismissToast(t.id)}
                className="opacity-50 hover:opacity-100"
                aria-label="Cerrar aviso"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
