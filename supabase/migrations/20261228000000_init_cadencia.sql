-- =============================================================================
-- Cadencia Kanban OS — Initial Postgres Schema + Auth + Row Level Security (RLS)
-- =============================================================================
-- Supports multi-user authentication via Supabase Auth, workspace isolation
-- with strict RLS, atomic JSONB snapshot sync, AND normalized relational mirror
-- tables ready for SQL analytics, BI, and future team collaboration.

-- 1. Workspaces & Membership
create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text not null default 'Mi Espacio Cadencia',
  created_at timestamptz not null default now()
);

create table if not exists public.workspace_members (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'owner' check (role in ('owner', 'admin', 'editor', 'viewer')),
  joined_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

-- 2. Atomic Workspace Snapshot (fast single-roundtrip hydration & undo-safe sync)
create table if not exists public.workspace_snapshots (
  workspace_id uuid primary key references public.workspaces (id) on delete cascade,
  state jsonb not null,
  version integer not null default 1,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);

-- 3. Normalized Relational Tables (for querying, reporting & BI integrations)
create table if not exists public.boards (
  id text not null,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null,
  prefix text not null,
  description text not null default '',
  industry text not null default '',
  flight_level smallint not null default 1 check (flight_level in (1, 2, 3)),
  accent text not null default '#6366f1',
  wip_enforcement text not null default 'soft' check (wip_enforcement in ('soft', 'hard')),
  sle_target_days integer,
  next_seq integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (workspace_id, id)
);

create table if not exists public.board_columns (
  id text not null,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  board_id text not null,
  title text not null,
  stage text not null check (stage in ('backlog', 'active', 'done')),
  position integer not null default 0,
  wip_limit integer,
  split_doing_done boolean not null default false,
  policy text not null default '',
  is_commitment_point boolean not null default false,
  is_delivery_point boolean not null default false,
  primary key (workspace_id, id),
  foreign key (workspace_id, board_id) references public.boards (workspace_id, id) on delete cascade
);

create table if not exists public.initiatives (
  id text not null,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  code text not null,
  title text not null,
  description text not null default '',
  bucket text not null check (bucket in ('run', 'grow', 'transform')),
  status text not null check (status in ('intake', 'evaluating', 'ready', 'executing', 'realized')),
  owner_id text,
  target_quarter text not null default '',
  outcome_metric text not null default '',
  linked_board_ids text[] not null default '{}',
  created_at timestamptz not null default now(),
  primary key (workspace_id, id)
);

create table if not exists public.cards (
  id text not null,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  board_id text not null,
  column_id text not null,
  sub_column text not null default 'doing' check (sub_column in ('doing', 'done')),
  position integer not null default 0,
  code text not null,
  title text not null,
  description text not null default '',
  service_class text not null default 'standard' check (service_class in ('expedite', 'fixed_date', 'standard', 'intangible')),
  assignee_id text,
  tags text[] not null default '{}',
  due_date date,
  blocked boolean not null default false,
  blocked_reason text not null default '',
  blocked_at timestamptz,
  total_blocked_ms bigint not null default 0,
  initiative_id text,
  created_at timestamptz not null default now(),
  committed_at timestamptz,
  completed_at timestamptz,
  primary key (workspace_id, id),
  foreign key (workspace_id, board_id) references public.boards (workspace_id, id) on delete cascade
);

-- Helpful indexes for flow analytics & filtering
create index if not exists idx_workspace_members_user on public.workspace_members (user_id);
create index if not exists idx_boards_workspace on public.boards (workspace_id);
create index if not exists idx_board_columns_board on public.board_columns (workspace_id, board_id, position);
create index if not exists idx_cards_board_col on public.cards (workspace_id, board_id, column_id);
create index if not exists idx_cards_completed on public.cards (workspace_id, board_id, completed_at) where completed_at is not null;
create index if not exists idx_cards_blocked on public.cards (workspace_id, board_id) where blocked = true;
create index if not exists idx_initiatives_workspace on public.initiatives (workspace_id, status);

-- 4. Security-definer helper for fast RLS evaluation (avoids policy recursion)
create or replace function public.is_workspace_member(ws_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.workspace_members wm
    where wm.workspace_id = ws_id
      and wm.user_id = auth.uid()
  );
$$;

revoke all on function public.is_workspace_member(uuid) from public;
grant execute on function public.is_workspace_member(uuid) to authenticated;

-- 5. Enable Row Level Security on every table
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.workspace_snapshots enable row level security;
alter table public.boards enable row level security;
alter table public.board_columns enable row level security;
alter table public.initiatives enable row level security;
alter table public.cards enable row level security;

-- Workspaces policies
drop policy if exists "workspaces_select_member" on public.workspaces;
create policy "workspaces_select_member" on public.workspaces
  for select to authenticated
  using (owner_id = auth.uid() or public.is_workspace_member(id));

drop policy if exists "workspaces_insert_owner" on public.workspaces;
create policy "workspaces_insert_owner" on public.workspaces
  for insert to authenticated
  with check (owner_id = auth.uid());

drop policy if exists "workspaces_update_owner" on public.workspaces;
create policy "workspaces_update_owner" on public.workspaces
  for update to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

drop policy if exists "workspaces_delete_owner" on public.workspaces;
create policy "workspaces_delete_owner" on public.workspaces
  for delete to authenticated
  using (owner_id = auth.uid());

-- Workspace members policies
drop policy if exists "wm_select_self_or_member" on public.workspace_members;
create policy "wm_select_self_or_member" on public.workspace_members
  for select to authenticated
  using (user_id = auth.uid() or public.is_workspace_member(workspace_id));

drop policy if exists "wm_insert_owner" on public.workspace_members;
create policy "wm_insert_owner" on public.workspace_members
  for insert to authenticated
  with check (
    user_id = auth.uid()
    or exists (select 1 from public.workspaces w where w.id = workspace_id and w.owner_id = auth.uid())
  );

drop policy if exists "wm_delete_owner" on public.workspace_members;
create policy "wm_delete_owner" on public.workspace_members
  for delete to authenticated
  using (exists (select 1 from public.workspaces w where w.id = workspace_id and w.owner_id = auth.uid()));

-- Generic workspace-scoped policies for snapshot & relational tables
do $$
declare
  tbl text;
begin
  foreach tbl in array array['workspace_snapshots', 'boards', 'board_columns', 'initiatives', 'cards'] loop
    execute format('drop policy if exists "%s_all_member" on public.%I', tbl, tbl);
    execute format(
      'create policy "%s_all_member" on public.%I for all to authenticated using (public.is_workspace_member(workspace_id)) with check (public.is_workspace_member(workspace_id))',
      tbl,
      tbl
    );
  end loop;
end $$;

-- 6. Automatically provision a personal workspace when a user signs up
create or replace function public.handle_new_user_workspace()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  new_ws_id uuid;
begin
  insert into public.workspaces (owner_id, name)
  values (new.id, coalesce(nullif(new.raw_user_meta_data ->> 'workspace_name', ''), 'Mi Espacio Cadencia'))
  returning id into new_ws_id;

  insert into public.workspace_members (workspace_id, user_id, role)
  values (new_ws_id, new.id, 'owner');

  return new;
end;
$$;

drop trigger if exists on_auth_user_created_workspace on auth.users;
create trigger on_auth_user_created_workspace
  after insert on auth.users
  for each row execute function public.handle_new_user_workspace();
