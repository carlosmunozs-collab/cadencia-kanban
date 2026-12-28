-- Complete the normalized mirror used for reporting and SQL analytics.
-- The workspace_snapshots row remains the application's atomic source of truth.

create table if not exists public.members (
  id text not null,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null,
  initials text not null,
  role text not null default '',
  color text not null default '#6366f1',
  primary key (workspace_id, id)
);

create table if not exists public.card_history (
  id text not null,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  card_id text not null,
  position integer not null default 0,
  at timestamptz not null,
  from_column_id text,
  from_sub text check (from_sub is null or from_sub in ('doing', 'done')),
  to_column_id text not null,
  to_sub text check (to_sub is null or to_sub in ('doing', 'done')),
  note text,
  primary key (workspace_id, id),
  foreign key (workspace_id, card_id) references public.cards (workspace_id, id) on delete cascade
);

create table if not exists public.comments (
  id text not null,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  card_id text not null,
  author_id text,
  text text not null,
  created_at timestamptz not null,
  primary key (workspace_id, id),
  foreign key (workspace_id, card_id) references public.cards (workspace_id, id) on delete cascade
);

create table if not exists public.subtasks (
  id text not null,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  card_id text not null,
  title text not null,
  done boolean not null default false,
  position integer not null default 0,
  primary key (workspace_id, id),
  foreign key (workspace_id, card_id) references public.cards (workspace_id, id) on delete cascade
);

create table if not exists public.settings (
  workspace_id uuid primary key references public.workspaces (id) on delete cascade,
  theme text not null check (theme in ('dark', 'light')),
  density text not null check (density in ('comfortable', 'compact')),
  wip_global_show_alerts boolean not null default true,
  portfolio_targets jsonb not null default '{"run":40,"grow":40,"transform":20}'::jsonb,
  portfolio_executing_wip_limit integer not null default 3,
  updated_at timestamptz not null default now()
);

create index if not exists idx_card_history_card_time on public.card_history (workspace_id, card_id, at);
create index if not exists idx_comments_card_time on public.comments (workspace_id, card_id, created_at);
create index if not exists idx_subtasks_card_position on public.subtasks (workspace_id, card_id, position);

alter table public.members enable row level security;
alter table public.card_history enable row level security;
alter table public.comments enable row level security;
alter table public.subtasks enable row level security;
alter table public.settings enable row level security;

drop policy if exists "members_all_member" on public.members;
create policy "members_all_member" on public.members for all to authenticated
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

drop policy if exists "card_history_all_member" on public.card_history;
create policy "card_history_all_member" on public.card_history for all to authenticated
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

drop policy if exists "comments_all_member" on public.comments;
create policy "comments_all_member" on public.comments for all to authenticated
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

drop policy if exists "subtasks_all_member" on public.subtasks;
create policy "subtasks_all_member" on public.subtasks for all to authenticated
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

drop policy if exists "settings_all_member" on public.settings;
create policy "settings_all_member" on public.settings for all to authenticated
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));
