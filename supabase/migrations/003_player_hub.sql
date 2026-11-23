create table public.players (
  id uuid primary key default gen_random_uuid(),
  minecraft_uuid uuid not null unique,
  username text not null check (username ~ '^[A-Za-z0-9_.]{3,17}$'),
  bio text not null default 'Perfil publico do jogador no FR32SURVIVAL.' check (char_length(bio) <= 300),
  banner_url text,
  first_join_at timestamptz,
  last_login_at timestamptz,
  playtime_seconds bigint not null default 0 check (playtime_seconds >= 0),
  is_online boolean not null default false,
  is_public boolean not null default true,
  verified_user_id uuid unique references public.profiles(id) on delete set null,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index players_username_lower_idx on public.players (lower(username));
create index players_username_trgm_prefix_idx on public.players (lower(username) text_pattern_ops);
create trigger players_touch before update on public.players
  for each row execute function public.touch_updated_at();

create table public.player_stats (
  player_id uuid primary key references public.players(id) on delete cascade,
  kills bigint not null default 0,
  deaths bigint not null default 0,
  mobs_killed bigint not null default 0,
  blocks_broken bigint not null default 0,
  blocks_placed bigint not null default 0,
  distance_walked numeric not null default 0,
  homes integer not null default 0,
  claims integer not null default 0,
  achievements integer not null default 0,
  events_won integer not null default 0,
  rank text,
  clan text,
  clan_role text,
  extra jsonb not null default '{}'::jsonb check (jsonb_typeof(extra) = 'object'),
  updated_at timestamptz not null default now()
);
create trigger player_stats_touch before update on public.player_stats
  for each row execute function public.touch_updated_at();

create table public.player_activity (
  id bigint generated always as identity primary key,
  player_id uuid not null references public.players(id) on delete cascade,
  type text not null default 'info' check (type in ('login','logout','info','achievement','event')),
  title text not null,
  description text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index player_activity_player_idx on public.player_activity (player_id, created_at desc);

create table public.player_verifications (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  code_hash text not null,
  expires_at timestamptz not null,
  used_at timestamptz,
  attempts integer not null default 0 check (attempts between 0 and 10),
  created_at timestamptz not null default now()
);
create index player_verifications_lookup_idx on public.player_verifications (code_hash) where used_at is null;
create index player_verifications_user_idx on public.player_verifications (user_id, created_at desc);
create index player_verifications_player_idx on public.player_verifications (player_id);

-- Rank monitor state (Discord bot), service role only
create table public.monitor_snapshots (
  key text primary key,
  snapshot jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.players enable row level security;
alter table public.player_stats enable row level security;
alter table public.player_activity enable row level security;
alter table public.player_verifications enable row level security;
alter table public.monitor_snapshots enable row level security;

-- Writes to players/stats/activity happen only through the API (service role).
create policy "players_public_read" on public.players for select to anon, authenticated
  using (is_public or verified_user_id = (select auth.uid()) or public.is_admin());
-- Verified owner may edit only bio/banner/is_public (enforced by column grants below)
create policy "players_owner_update" on public.players for update to authenticated
  using (verified_user_id = (select auth.uid()))
  with check (verified_user_id = (select auth.uid()));
revoke update on public.players from authenticated, anon;
grant update (bio, banner_url, is_public) on public.players to authenticated;

create policy "player_stats_read" on public.player_stats for select to anon, authenticated
  using (exists (select 1 from public.players p where p.id = player_id and (p.is_public or p.verified_user_id = (select auth.uid()) or public.is_admin())));
create policy "player_activity_read" on public.player_activity for select to anon, authenticated
  using (exists (select 1 from public.players p where p.id = player_id and (p.is_public or p.verified_user_id = (select auth.uid()) or public.is_admin())));
create policy "player_verifications_own_read" on public.player_verifications for select to authenticated
  using (user_id = (select auth.uid()));
-- monitor_snapshots: no policies = service role only
