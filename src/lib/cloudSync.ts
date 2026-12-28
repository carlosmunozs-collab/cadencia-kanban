import { AppState } from '../types';
import { supabase } from './supabase';

export interface CloudWorkspace {
  id: string;
  name: string;
  role: string;
}

/**
 * Fetches the authenticated user's primary workspace.
 * Falls back to creating one if the signup trigger didn't run (e.g. legacy user).
 */
export async function ensureUserWorkspace(userId: string): Promise<CloudWorkspace | null> {
  if (!supabase) return null;

  const { data: membership, error: memErr } = await supabase
    .from('workspace_members')
    .select('workspace_id, role, workspaces ( id, name )')
    .eq('user_id', userId)
    .order('joined_at', { ascending: true })
    .limit(1)
    .maybeSingle();

  if (!memErr && membership?.workspace_id) {
    const ws = membership.workspaces as unknown as { id: string; name: string } | null;
    return {
      id: membership.workspace_id,
      name: ws?.name || 'Mi Espacio Cadencia',
      role: membership.role || 'owner',
    };
  }

  // Fallback creation if missing
  const { data: created, error: createErr } = await supabase
    .from('workspaces')
    .insert({ owner_id: userId, name: 'Mi Espacio Cadencia' })
    .select('id, name')
    .single();

  if (createErr || !created) return null;

  await supabase.from('workspace_members').upsert({
    workspace_id: created.id,
    user_id: userId,
    role: 'owner',
  });

  return { id: created.id, name: created.name, role: 'owner' };
}

export async function loadWorkspaceSnapshot(workspaceId: string): Promise<AppState | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('workspace_snapshots')
    .select('state')
    .eq('workspace_id', workspaceId)
    .maybeSingle();

  if (error || !data?.state) return null;
  return data.state as AppState;
}

/**
 * Saves atomic JSONB snapshot and mirrors normalized tables for SQL reporting / BI.
 */
export async function saveWorkspaceState(
  workspaceId: string,
  userId: string,
  state: AppState,
  syncNormalized = true
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) return { ok: false, error: 'Supabase no configurado' };

  const { error: snapErr } = await supabase.from('workspace_snapshots').upsert({
    workspace_id: workspaceId,
    state,
    version: state.version || 1,
    updated_by: userId,
    updated_at: new Date().toISOString(),
  });

  if (snapErr) {
    return { ok: false, error: snapErr.message };
  }

  if (syncNormalized) {
    try {
      if (state.members.length > 0) {
        const { error } = await supabase.from('members').upsert(
          state.members.map((member) => ({
            id: member.id,
            workspace_id: workspaceId,
            name: member.name,
            initials: member.initials,
            role: member.role,
            color: member.color,
          }))
        );
        if (error) throw error;
      }

      // Mirror boards
      if (state.boards.length > 0) {
        const { error: boardsErr } = await supabase.from('boards').upsert(
          state.boards.map((b) => ({
            id: b.id,
            workspace_id: workspaceId,
            name: b.name,
            prefix: b.prefix,
            description: b.description,
            industry: b.industry,
            flight_level: b.flightLevel,
            accent: b.accent,
            wip_enforcement: b.wipEnforcement,
            sle_target_days: b.sleTargetDays,
            next_seq: b.nextSeq,
            created_at: b.createdAt,
            updated_at: new Date().toISOString(),
          }))
        );
        if (boardsErr) throw boardsErr;

        const allCols = state.boards.flatMap((b) =>
          b.columns.map((c, idx) => ({
            id: c.id,
            workspace_id: workspaceId,
            board_id: b.id,
            title: c.title,
            stage: c.stage,
            position: idx,
            wip_limit: c.wipLimit,
            split_doing_done: c.splitDoingDone,
            policy: c.policy,
            is_commitment_point: Boolean(c.isCommitmentPoint),
            is_delivery_point: Boolean(c.isDeliveryPoint),
          }))
        );
        if (allCols.length > 0) {
          const { error } = await supabase.from('board_columns').upsert(allCols);
          if (error) throw error;
        }
      }

      if (state.initiatives.length > 0) {
        const { error } = await supabase.from('initiatives').upsert(
          state.initiatives.map((i) => ({
            id: i.id,
            workspace_id: workspaceId,
            code: i.code,
            title: i.title,
            description: i.description,
            bucket: i.bucket,
            status: i.status,
            owner_id: i.ownerId,
            target_quarter: i.targetQuarter,
            outcome_metric: i.outcomeMetric,
            linked_board_ids: i.linkedBoardIds,
            created_at: i.createdAt,
          }))
        );
        if (error) throw error;
      }

      if (state.cards.length > 0) {
        const { error } = await supabase.from('cards').upsert(
          state.cards.map((c) => ({
            id: c.id,
            workspace_id: workspaceId,
            board_id: c.boardId,
            column_id: c.columnId,
            sub_column: c.subColumn,
            position: c.order,
            code: c.code,
            title: c.title,
            description: c.description,
            service_class: c.serviceClass,
            assignee_id: c.assigneeId,
            tags: c.tags,
            due_date: c.dueDate,
            blocked: c.blocked,
            blocked_reason: c.blockedReason,
            blocked_at: c.blockedAt,
            total_blocked_ms: Math.round(c.totalBlockedMs || 0),
            initiative_id: c.initiativeId,
            created_at: c.createdAt,
            committed_at: c.committedAt,
            completed_at: c.completedAt,
          }))
        );
        if (error) throw error;

        const history = state.cards.flatMap((card) =>
          card.history.map((event, position) => ({
            id: event.id,
            workspace_id: workspaceId,
            card_id: card.id,
            position,
            at: event.at,
            from_column_id: event.fromColumnId,
            from_sub: event.fromSub ?? null,
            to_column_id: event.toColumnId,
            to_sub: event.toSub ?? null,
            note: event.note ?? null,
          }))
        );
        if (history.length > 0) {
          const { error: historyErr } = await supabase.from('card_history').upsert(history);
          if (historyErr) throw historyErr;
        }

        const comments = state.cards.flatMap((card) =>
          card.comments.map((comment) => ({
            id: comment.id,
            workspace_id: workspaceId,
            card_id: card.id,
            author_id: comment.authorId,
            text: comment.text,
            created_at: comment.createdAt,
          }))
        );
        if (comments.length > 0) {
          const { error: commentsErr } = await supabase.from('comments').upsert(comments);
          if (commentsErr) throw commentsErr;
        }

        const subtasks = state.cards.flatMap((card) =>
          card.subtasks.map((subtask, position) => ({
            id: subtask.id,
            workspace_id: workspaceId,
            card_id: card.id,
            title: subtask.title,
            done: subtask.done,
            position,
          }))
        );
        if (subtasks.length > 0) {
          const { error: subtasksErr } = await supabase.from('subtasks').upsert(subtasks);
          if (subtasksErr) throw subtasksErr;
        }
      }

      const { error: settingsErr } = await supabase.from('settings').upsert({
        workspace_id: workspaceId,
        theme: state.settings.theme,
        density: state.settings.density,
        wip_global_show_alerts: state.settings.wipGlobalShowAlerts,
        portfolio_targets: state.settings.portfolioTargets,
        portfolio_executing_wip_limit: state.settings.portfolioExecutingWipLimit,
        updated_at: new Date().toISOString(),
      });
      if (settingsErr) throw settingsErr;
    } catch {
      // The atomic snapshot remains the source of truth; mirror failures do not lose user data.
    }
  }

  return { ok: true };
}
