-- Helpers
create or replace function public.touch_updated_at()
returns trigger language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Staff roles (separate table: users can never write to it)
create table public.staff_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('admin','super_admin')),
  granted_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.staff_roles enable row level security;

create or replace function public.is_admin()
returns boolean language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.staff_roles where user_id = (select auth.uid()));
$$;

create or replace function public.is_super_admin()
returns boolean language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.staff_roles where user_id = (select auth.uid()) and role = 'super_admin');
$$;

revoke all on function public.is_admin() from public, anon;
revoke all on function public.is_super_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_super_admin() to authenticated;

create policy "staff_roles_select" on public.staff_roles
  for select to authenticated
  using (user_id = (select auth.uid()) or public.is_super_admin());
create policy "staff_roles_super_admin_write" on public.staff_roles
  for all to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

-- Site user profiles
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  minecraft_username text check (minecraft_username ~ '^[A-Za-z0-9_.]{3,16}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index profiles_username_lower_idx on public.profiles (lower(minecraft_username));
alter table public.profiles enable row level security;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

create policy "profiles_public_read" on public.profiles
  for select to anon, authenticated using (true);
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer
set search_path = ''
as $$
declare
  uname text := nullif(trim(new.raw_user_meta_data ->> 'minecraft_username'), '');
begin
  begin
    insert into public.profiles (id, minecraft_username) values (new.id, uname);
  exception when others then
    insert into public.profiles (id) values (new.id);
  end;
  return new;
end;
$$;
revoke all on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Audit log
create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  table_name text not null,
  row_id text,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_log_created_idx on public.audit_log (created_at desc);
alter table public.audit_log enable row level security;
create policy "audit_log_admin_read" on public.audit_log
  for select to authenticated using (public.is_admin());

create or replace function public.log_admin_action()
returns trigger language plpgsql security definer
set search_path = ''
as $$
declare
  rec jsonb := to_jsonb(coalesce(new, old));
begin
  if (select auth.uid()) is not null then
    insert into public.audit_log (actor_id, action, table_name, row_id, detail)
    values ((select auth.uid()), tg_op, tg_table_name, rec ->> 'id',
            case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end);
  end if;
  return coalesce(new, old);
end;
$$;
revoke all on function public.log_admin_action() from public, anon, authenticated;
