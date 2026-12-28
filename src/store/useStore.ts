import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppSettings,
  AppState,
  Board,
  Card,
  Column,
  Initiative,
  ServiceClass,
  SubColumnKey,
} from '../types';
import { BoardTemplate, createSeedState } from '../data/seed';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { ensureUserWorkspace, loadWorkspaceSnapshot, saveWorkspaceState } from '../lib/cloudSync';
import type { User } from '@supabase/supabase-js';

const STORAGE_KEY = 'cadencia_state_v1';
const MAX_HISTORY = 30;

export type SyncStatus =
  | 'loading'
  | 'disk-saved'
  | 'disk-saving'
  | 'cloud-saved'
  | 'cloud-saving'
  | 'local-only'
  | 'error';

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'info' | 'success' | 'warning' | 'error';
  actionLabel?: string;
  onAction?: () => void;
}

function uid(prefix = 'id') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function useCadenciaStore() {
  const [state, setState] = useState<AppState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved) as AppState;
    } catch {
      // ignore
    }
    return createSeedState();
  });

  const [past, setPast] = useState<AppState[]>([]);
  const [future, setFuture] = useState<AppState[]>([]);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('loading');
  const [dbPath, setDbPath] = useState<string>('');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const serverAvailable = useRef(false);
  const saveTimer = useRef<number | null>(null);
  const hydrated = useRef(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [cloudHydratedFor, setCloudHydratedFor] = useState<string | null>(null);
  const [workspaceName, setWorkspaceName] = useState<string>('');
  const [localDemoBypass, setLocalDemoBypass] = useState(false);

  const pushToast = useCallback((msg: Omit<ToastMessage, 'id'>) => {
    const id = uid('t');
    setToasts((prev) => [...prev.slice(-3), { ...msg, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Track Supabase Auth session when configured
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthReady(true);
      return;
    }

    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setAuthUser(data.session?.user ?? null);
      setAuthReady(true);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      setAuthUser(session?.user ?? null);
      if (session?.user) {
        setLocalDemoBypass(false);
      } else {
        setWorkspaceId(null);
        setWorkspaceName('');
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  // Initial load from Supabase Cloud OR local server.mjs
  useEffect(() => {
    if (isSupabaseConfigured) {
      if (!authReady) return;
      if (!authUser) {
        setCloudHydratedFor(null);
        setWorkspaceId(null);
        setWorkspaceName('');
        hydrated.current = true;
        setSyncStatus('local-only');
        return;
      }

      let cancelled = false;
      setCloudHydratedFor(null);
      setWorkspaceId(null);
      setWorkspaceName('');
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
      setSyncStatus('loading');
      (async () => {
        try {
          const ws = await ensureUserWorkspace(authUser.id);
          if (!ws || cancelled) {
            if (!cancelled) setSyncStatus('error');
            return;
          }
          setWorkspaceId(ws.id);
          setWorkspaceName(ws.name);

          const snapshot = await loadWorkspaceSnapshot(ws.id);
          if (cancelled) return;

          if (snapshot && Array.isArray(snapshot.boards) && snapshot.boards.length > 0) {
            setState(snapshot);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
            setCloudHydratedFor(`${authUser.id}:${ws.id}`);
            setSyncStatus('cloud-saved');
          } else {
            // New user workspace -> seed demo dataset automatically!
            const seeded = createSeedState();
            setState(seeded);
            const saved = await saveWorkspaceState(ws.id, authUser.id, seeded, true);
            if (saved.ok) setCloudHydratedFor(`${authUser.id}:${ws.id}`);
            setSyncStatus(saved.ok ? 'cloud-saved' : 'error');
            if (saved.ok) {
              pushToast({ text: 'Espacio inicializado con tableros demo en Supabase', tone: 'success' });
            }
          }
        } catch {
          if (!cancelled) setSyncStatus('error');
        } finally {
          hydrated.current = true;
        }
      })();
      return () => {
        cancelled = true;
      };
    }

    let cancelled = false;
    (async () => {
      try {
        const healthRes = await fetch('/api/health', { cache: 'no-store' });
        if (!healthRes.ok) throw new Error('no api');
        const health = await healthRes.json();
        if (cancelled) return;
        serverAvailable.current = true;
        setDbPath(health.dbPath || '');

        const stateRes = await fetch('/api/state', { cache: 'no-store' });
        const payload = await stateRes.json();
        if (cancelled) return;

        if (payload.exists && payload.data) {
          setState(payload.data);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(payload.data));
          setSyncStatus('disk-saved');
        } else {
          // Persist initial seed/localStorage to disk immediately
          const initial = state;
          await fetch('/api/state', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(initial),
          });
          setSyncStatus('disk-saved');
        }
      } catch {
        if (!cancelled) {
          serverAvailable.current = false;
          setSyncStatus('local-only');
        }
      } finally {
        hydrated.current = true;
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authReady, authUser?.id]);

  // Persist changes to localStorage + Supabase Cloud OR atomic disk API
  useEffect(() => {
    if (!hydrated.current) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota error
    }

    if (
      isSupabaseConfigured &&
      authUser &&
      workspaceId &&
      cloudHydratedFor === `${authUser.id}:${workspaceId}`
    ) {
      setSyncStatus('cloud-saving');
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
      saveTimer.current = window.setTimeout(async () => {
        const res = await saveWorkspaceState(workspaceId, authUser.id, state, true);
        setSyncStatus(res.ok ? 'cloud-saved' : 'error');
      }, 650);
      return;
    }

    if (!serverAvailable.current) {
      setSyncStatus('local-only');
      return;
    }

    setSyncStatus('disk-saving');
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(async () => {
      try {
        const res = await fetch('/api/state', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(state),
        });
        setSyncStatus(res.ok ? 'disk-saved' : 'error');
      } catch {
        setSyncStatus('error');
      }
    }, 280);
  }, [state, authUser?.id, workspaceId, cloudHydratedFor]);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setAuthUser(null);
    setWorkspaceId(null);
    setWorkspaceName('');
    setLocalDemoBypass(false);
    pushToast({ text: 'Sesión cerrada', tone: 'info' });
  }, [pushToast]);

  // Apply theme class to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (state.settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', state.settings.theme === 'dark' ? '#090b0f' : '#f4f5f7');
  }, [state.settings.theme]);

  const mutate = useCallback(
    (updater: (prev: AppState) => AppState, recordHistory = true) => {
      setState((prev) => {
        const next = updater(prev);
        if (next === prev) return prev;
        if (recordHistory) {
          setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), prev]);
          setFuture([]);
        }
        return { ...next, updatedAt: new Date().toISOString() };
      });
    },
    []
  );

  const undo = useCallback(() => {
    setPast((prevPast) => {
      if (prevPast.length === 0) return prevPast;
      const previous = prevPast[prevPast.length - 1];
      setFuture((f) => [state, ...f.slice(0, MAX_HISTORY - 1)]);
      setState(previous);
      pushToast({ text: 'Acción deshecha', tone: 'info' });
      return prevPast.slice(0, -1);
    });
  }, [state, pushToast]);

  const redo = useCallback(() => {
    setFuture((prevFuture) => {
      if (prevFuture.length === 0) return prevFuture;
      const next = prevFuture[0];
      setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), state]);
      setState(next);
      pushToast({ text: 'Acción rehecha', tone: 'info' });
      return prevFuture.slice(1);
    });
  }, [state, pushToast]);

  // ---- Boards ----
  const setActiveBoard = useCallback((boardId: string) => {
    mutate((s) => ({ ...s, activeBoardId: boardId }), false);
  }, [mutate]);

  const createBoardFromTemplate = useCallback(
    (template: BoardTemplate, customName?: string, customPrefix?: string) => {
      const boardId = uid('board');
      const cols: Column[] = template.columns.map((c, idx) => ({
        ...c,
        id: `${boardId}-c${idx + 1}`,
      }));
      const newBoard: Board = {
        id: boardId,
        name: customName?.trim() || template.name,
        prefix: (customPrefix?.trim() || template.prefix).toUpperCase().slice(0, 5),
        description: template.description,
        industry: template.industry,
        flightLevel: template.flightLevel,
        accent: template.accent,
        icon: 'Layers',
        wipEnforcement: 'soft',
        sleTargetDays: null,
        nextSeq: 1,
        columns: cols,
        createdAt: new Date().toISOString(),
      };
      mutate((s) => ({
        ...s,
        boards: [...s.boards, newBoard],
        activeBoardId: boardId,
      }));
      pushToast({ text: `Tablero "${newBoard.name}" creado`, tone: 'success' });
      return boardId;
    },
    [mutate, pushToast]
  );

  const updateBoard = useCallback(
    (boardId: string, patch: Partial<Board>) => {
      mutate((s) => ({
        ...s,
        boards: s.boards.map((b) => (b.id === boardId ? { ...b, ...patch } : b)),
      }));
    },
    [mutate]
  );

  const deleteBoard = useCallback(
    (boardId: string) => {
      mutate((s) => {
        if (s.boards.length <= 1) return s;
        const remaining = s.boards.filter((b) => b.id !== boardId);
        return {
          ...s,
          boards: remaining,
          cards: s.cards.filter((c) => c.boardId !== boardId),
          activeBoardId: s.activeBoardId === boardId ? remaining[0].id : s.activeBoardId,
        };
      });
      pushToast({ text: 'Tablero eliminado', tone: 'warning' });
    },
    [mutate, pushToast]
  );

  const addColumn = useCallback(
    (boardId: string, column: Omit<Column, 'id'>) => {
      mutate((s) => ({
        ...s,
        boards: s.boards.map((b) =>
          b.id === boardId
            ? { ...b, columns: [...b.columns, { ...column, id: uid('col') }] }
            : b
        ),
      }));
      pushToast({ text: `Columna "${column.title}" añadida`, tone: 'success' });
    },
    [mutate, pushToast]
  );

  const updateColumn = useCallback(
    (boardId: string, columnId: string, patch: Partial<Column>) => {
      mutate((s) => ({
        ...s,
        boards: s.boards.map((b) =>
          b.id === boardId
            ? {
                ...b,
                columns: b.columns.map((c) => {
                  if (c.id === columnId) return { ...c, ...patch };
                  // Ensure single commitment / delivery marker if toggled on
                  if (patch.isCommitmentPoint && c.isCommitmentPoint) return { ...c, isCommitmentPoint: false };
                  if (patch.isDeliveryPoint && c.isDeliveryPoint) return { ...c, isDeliveryPoint: false };
                  return c;
                }),
              }
            : b
        ),
      }));
    },
    [mutate]
  );

  const moveColumn = useCallback(
    (boardId: string, columnId: string, direction: -1 | 1) => {
      mutate((s) => ({
        ...s,
        boards: s.boards.map((b) => {
          if (b.id !== boardId) return b;
          const idx = b.columns.findIndex((c) => c.id === columnId);
          const target = idx + direction;
          if (idx < 0 || target < 0 || target >= b.columns.length) return b;
          const next = [...b.columns];
          const [item] = next.splice(idx, 1);
          next.splice(target, 0, item);
          return { ...b, columns: next };
        }),
      }));
    },
    [mutate]
  );

  const deleteColumn = useCallback(
    (boardId: string, columnId: string) => {
      mutate((s) => {
        const board = s.boards.find((b) => b.id === boardId);
        if (!board || board.columns.length <= 2) return s;
        const fallbackCol = board.columns.find((c) => c.id !== columnId)!;
        return {
          ...s,
          boards: s.boards.map((b) =>
            b.id === boardId
              ? { ...b, columns: b.columns.filter((c) => c.id !== columnId) }
              : b
          ),
          cards: s.cards.map((c) =>
            c.boardId === boardId && c.columnId === columnId
              ? { ...c, columnId: fallbackCol.id, subColumn: 'doing' }
              : c
          ),
        };
      });
      pushToast({ text: 'Columna eliminada (tarjetas reubicadas)', tone: 'info' });
    },
    [mutate, pushToast]
  );

  // ---- Cards ----
  const createCard = useCallback(
    (input: {
      boardId: string;
      columnId: string;
      subColumn?: SubColumnKey;
      title: string;
      description?: string;
      serviceClass?: ServiceClass;
      assigneeId?: string | null;
      tags?: string[];
      dueDate?: string | null;
      initiativeId?: string | null;
    }) => {
      let createdId = '';
      mutate((s) => {
        const board = s.boards.find((b) => b.id === input.boardId);
        const col = board?.columns.find((c) => c.id === input.columnId);
        if (!board || !col) return s;

        const now = new Date().toISOString();
        const seq = board.nextSeq;
        createdId = uid('card');
        const colCards = s.cards.filter((c) => c.boardId === input.boardId && c.columnId === input.columnId);

        const newCard: Card = {
          id: createdId,
          code: `${board.prefix}-${String(seq).padStart(3, '0')}`,
          boardId: input.boardId,
          columnId: input.columnId,
          subColumn: input.subColumn || 'doing',
          order: colCards.length,
          title: input.title.trim(),
          description: input.description || '',
          serviceClass: input.serviceClass || 'standard',
          assigneeId: input.assigneeId ?? null,
          tags: input.tags || [],
          dueDate: input.dueDate ?? null,
          blocked: false,
          blockedReason: '',
          blockedAt: null,
          totalBlockedMs: 0,
          subtasks: [],
          comments: [],
          initiativeId: input.initiativeId ?? null,
          createdAt: now,
          committedAt: col.stage !== 'backlog' ? now : null,
          completedAt: col.stage === 'done' ? now : null,
          history: [
            {
              id: uid('h'),
              at: now,
              fromColumnId: null,
              toColumnId: col.id,
              toSub: col.splitDoingDone ? input.subColumn || 'doing' : undefined,
            },
          ],
        };

        return {
          ...s,
          boards: s.boards.map((b) => (b.id === board.id ? { ...b, nextSeq: seq + 1 } : b)),
          cards: [...s.cards, newCard],
        };
      });
      return createdId;
    },
    [mutate]
  );

  const updateCard = useCallback(
    (cardId: string, patch: Partial<Card>) => {
      mutate((s) => ({
        ...s,
        cards: s.cards.map((c) => {
          if (c.id !== cardId) return c;
          let updated = { ...c, ...patch };
          // Handle blocked time tracking automatically
          if (patch.blocked === true && !c.blocked) {
            updated.blockedAt = new Date().toISOString();
          } else if (patch.blocked === false && c.blocked) {
            const elapsed = c.blockedAt ? Math.max(0, Date.now() - new Date(c.blockedAt).getTime()) : 0;
            updated.totalBlockedMs = (c.totalBlockedMs || 0) + elapsed;
            updated.blockedAt = null;
          }
          return updated;
        }),
      }));
    },
    [mutate]
  );

  const moveCard = useCallback(
    (cardId: string, toColumnId: string, toSub: SubColumnKey = 'doing', toOrder?: number): { ok: boolean; reason?: string } => {
      const card = state.cards.find((c) => c.id === cardId);
      if (!card) return { ok: false };
      const board = state.boards.find((b) => b.id === card.boardId);
      const targetCol = board?.columns.find((c) => c.id === toColumnId);
      if (!board || !targetCol) return { ok: false };

      const isChangingCol = card.columnId !== toColumnId;
      const isChangingSub = card.subColumn !== toSub;

      // Hard WIP check (Expedite bypasses normal WIP limits per Kanban Method)
      if (isChangingCol && targetCol.wipLimit !== null && card.serviceClass !== 'expedite') {
        const countInTarget = state.cards.filter(
          (c) => c.boardId === board.id && c.columnId === toColumnId && c.id !== card.id
        ).length;
        if (countInTarget >= targetCol.wipLimit) {
          if (board.wipEnforcement === 'hard') {
            pushToast({
              text: `Límite WIP (${targetCol.wipLimit}) alcanzado en "${targetCol.title}". Termina una tarjeta antes de jalar otra.`,
              tone: 'error',
            });
            return { ok: false, reason: 'hard-wip' };
          } else {
            pushToast({
              text: `WIP superado en "${targetCol.title}" (${countInTarget + 1}/${targetCol.wipLimit}). Considera hacer swarming.`,
              tone: 'warning',
            });
          }
        }
      }

      mutate((s) => {
        const now = new Date().toISOString();
        const nextCards = s.cards.map((c) => {
          if (c.id !== cardId) return c;
          const committedAt =
            c.committedAt || (targetCol.stage !== 'backlog' || targetCol.isCommitmentPoint ? now : null);
          const completedAt = targetCol.stage === 'done' ? c.completedAt || now : null;
          const history =
            isChangingCol || isChangingSub
              ? [
                  ...c.history,
                  {
                    id: uid('h'),
                    at: now,
                    fromColumnId: c.columnId,
                    fromSub: c.subColumn,
                    toColumnId,
                    toSub: targetCol.splitDoingDone ? toSub : undefined,
                  },
                ]
              : c.history;

          return {
            ...c,
            columnId: toColumnId,
            subColumn: targetCol.splitDoingDone ? toSub : 'doing',
            order: toOrder !== undefined ? toOrder : c.order,
            committedAt,
            completedAt,
            history,
          };
        });

        // Re-normalize order in target column
        const inTarget = nextCards
          .filter((c) => c.boardId === board.id && c.columnId === toColumnId && c.subColumn === (targetCol.splitDoingDone ? toSub : 'doing'))
          .sort((a, b) => a.order - b.order);
        const orderMap = new Map<string, number>();
        if (toOrder !== undefined) {
          const without = inTarget.filter((c) => c.id !== cardId);
          const moved = inTarget.find((c) => c.id === cardId);
          if (moved) {
            const clamped = Math.max(0, Math.min(without.length, toOrder));
            without.splice(clamped, 0, moved);
            without.forEach((c, i) => orderMap.set(c.id, i));
          }
        } else {
          inTarget.forEach((c, i) => orderMap.set(c.id, i));
        }

        return {
          ...s,
          cards: nextCards.map((c) => (orderMap.has(c.id) ? { ...c, order: orderMap.get(c.id)! } : c)),
        };
      });

      return { ok: true };
    },
    [state, mutate, pushToast]
  );

  const deleteCard = useCallback(
    (cardId: string) => {
      const target = state.cards.find((c) => c.id === cardId);
      mutate((s) => ({
        ...s,
        cards: s.cards.filter((c) => c.id !== cardId),
      }));
      if (target) {
        pushToast({
          text: `${target.code} eliminada`,
          tone: 'info',
          actionLabel: 'Deshacer',
          onAction: undo,
        });
      }
    },
    [state.cards, mutate, pushToast, undo]
  );

  const addSubtask = useCallback(
    (cardId: string, title: string) => {
      if (!title.trim()) return;
      mutate((s) => ({
        ...s,
        cards: s.cards.map((c) =>
          c.id === cardId
            ? { ...c, subtasks: [...c.subtasks, { id: uid('st'), title: title.trim(), done: false }] }
            : c
        ),
      }));
    },
    [mutate]
  );

  const toggleSubtask = useCallback(
    (cardId: string, subtaskId: string) => {
      mutate((s) => ({
        ...s,
        cards: s.cards.map((c) =>
          c.id === cardId
            ? {
                ...c,
                subtasks: c.subtasks.map((st) =>
                  st.id === subtaskId ? { ...st, done: !st.done } : st
                ),
              }
            : c
        ),
      }));
    },
    [mutate]
  );

  const deleteSubtask = useCallback(
    (cardId: string, subtaskId: string) => {
      mutate((s) => ({
        ...s,
        cards: s.cards.map((c) =>
          c.id === cardId ? { ...c, subtasks: c.subtasks.filter((st) => st.id !== subtaskId) } : c
        ),
      }));
    },
    [mutate]
  );

  const addComment = useCallback(
    (cardId: string, text: string, authorId?: string) => {
      if (!text.trim()) return;
      mutate((s) => ({
        ...s,
        cards: s.cards.map((c) =>
          c.id === cardId
            ? {
                ...c,
                comments: [
                  ...c.comments,
                  {
                    id: uid('cm'),
                    authorId: authorId || s.members[0]?.id || 'm-carlos',
                    text: text.trim(),
                    createdAt: new Date().toISOString(),
                  },
                ],
              }
            : c
        ),
      }));
    },
    [mutate]
  );

  // ---- Initiatives (FL3 Portfolio) ----
  const createInitiative = useCallback(
    (input: Omit<Initiative, 'id' | 'code' | 'createdAt'>) => {
      mutate((s) => {
        const nextNum = s.initiatives.length + 1;
        const created: Initiative = {
          ...input,
          id: uid('init'),
          code: `INI-${String(nextNum).padStart(2, '0')}`,
          createdAt: new Date().toISOString(),
        };
        return { ...s, initiatives: [...s.initiatives, created] };
      });
      pushToast({ text: 'Iniciativa estratégica creada', tone: 'success' });
    },
    [mutate, pushToast]
  );

  const updateInitiative = useCallback(
    (id: string, patch: Partial<Initiative>) => {
      mutate((s) => ({
        ...s,
        initiatives: s.initiatives.map((i) => (i.id === id ? { ...i, ...patch } : i)),
      }));
    },
    [mutate]
  );

  const deleteInitiative = useCallback(
    (id: string) => {
      mutate((s) => ({
        ...s,
        initiatives: s.initiatives.filter((i) => i.id !== id),
        cards: s.cards.map((c) => (c.initiativeId === id ? { ...c, initiativeId: null } : c)),
      }));
    },
    [mutate]
  );

  // ---- Settings & Data IO ----
  const updateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      mutate((s) => ({ ...s, settings: { ...s.settings, ...patch } }), false);
    },
    [mutate]
  );

  const importState = useCallback(
    (raw: AppState) => {
      if (!raw || !Array.isArray(raw.boards) || !Array.isArray(raw.cards)) {
        pushToast({ text: 'Archivo JSON inválido para Cadencia', tone: 'error' });
        return false;
      }
      mutate(() => raw);
      pushToast({ text: 'Datos importados correctamente', tone: 'success' });
      return true;
    },
    [mutate, pushToast]
  );

  const resetToDemo = useCallback(() => {
    const fresh = createSeedState();
    mutate(() => fresh);
    pushToast({ text: 'Datos de demostración restaurados', tone: 'info' });
  }, [mutate, pushToast]);

  const startBlankWorkspace = useCallback(() => {
    const blankBoardId = uid('board');
    const now = new Date().toISOString();
    const blank: AppState = {
      version: 1,
      activeBoardId: blankBoardId,
      members: state.members,
      boards: [
        {
          id: blankBoardId,
          name: 'Mi Tablero Principal',
          prefix: 'KAN',
          description: 'Espacio limpio listo para diseñar tu flujo real.',
          industry: 'Personalizado',
          flightLevel: 1,
          accent: '#6366f1',
          icon: 'Layers',
          wipEnforcement: 'soft',
          sleTargetDays: null,
          nextSeq: 1,
          createdAt: now,
          columns: [
            { id: `${blankBoardId}-c1`, title: 'Opciones / Backlog', stage: 'backlog', wipLimit: null, splitDoingDone: false, policy: 'Ideas sin compromiso.' },
            { id: `${blankBoardId}-c2`, title: 'Listo (DoR)', stage: 'backlog', wipLimit: 5, splitDoingDone: false, policy: 'Criterios claros antes de iniciar.', isCommitmentPoint: true },
            { id: `${blankBoardId}-c3`, title: 'En Curso', stage: 'active', wipLimit: 3, splitDoingDone: true, policy: 'Limitar WIP para reducir cambio de contexto.' },
            { id: `${blankBoardId}-c4`, title: 'Revisión', stage: 'active', wipLimit: 2, splitDoingDone: false, policy: 'Verificar calidad antes de cerrar.' },
            { id: `${blankBoardId}-c5`, title: 'Completado', stage: 'done', wipLimit: null, splitDoingDone: false, policy: 'Entregado y validado.', isDeliveryPoint: true },
          ],
        },
      ],
      cards: [],
      initiatives: [],
      settings: state.settings,
      updatedAt: now,
    };
    mutate(() => blank);
    pushToast({ text: 'Espacio limpio creado', tone: 'success' });
  }, [state.members, state.settings, mutate, pushToast]);

  return {
    state,
    syncStatus,
    dbPath,
    serverAvailable: serverAvailable.current,
    isSupabaseConfigured,
    authUser,
    authReady,
    workspaceName,
    localDemoBypass,
    setLocalDemoBypass,
    signOut,
    canUndo: past.length > 0,
    canRedo: future.length > 0,
    toasts,
    pushToast,
    dismissToast,
    undo,
    redo,
    setActiveBoard,
    createBoardFromTemplate,
    updateBoard,
    deleteBoard,
    addColumn,
    updateColumn,
    moveColumn,
    deleteColumn,
    createCard,
    updateCard,
    moveCard,
    deleteCard,
    addSubtask,
    toggleSubtask,
    deleteSubtask,
    addComment,
    createInitiative,
    updateInitiative,
    deleteInitiative,
    updateSettings,
    importState,
    resetToDemo,
    startBlankWorkspace,
  };
}
