-- Two-factor authentication enforced in the DATABASE, not in the browser.
-- A password login yields an "aal1" session; after the TOTP code it becomes "aal2" (claim in the JWT).

-- True when the session may act: it is aal2, or the user has no verified 2FA factor.
-- A user who enabled 2FA can therefore NOT write anything with a password-only session.
create or replace function public.mfa_ok()
returns boolean language sql stable security definer
set search_path = ''
as $$
  select coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
      or not exists (
        select 1 from auth.mfa_factors f
        where f.user_id = (select auth.uid()) and f.status = 'verified'
      );
$$;
revoke all on function public.mfa_ok() from public, anon;
grant execute on function public.mfa_ok() to authenticated;

-- Staff must always be on an aal2 session (2FA is mandatory for admins).
create or replace function public.is_admin()
returns boolean language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.staff_roles where user_id = (select auth.uid()))
     and coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2';
$$;

create or replace function public.is_super_admin()
returns boolean language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.staff_roles where user_id = (select auth.uid()) and role = 'super_admin')
     and coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2';
$$;

-- User-owned writes require mfa_ok().
drop policy likes_insert_own on public.likes;
create policy likes_insert_own on public.likes for insert to authenticated
  with check (user_id = (select auth.uid()) and public.mfa_ok());
drop policy likes_delete_own on public.likes;
create policy likes_delete_own on public.likes for delete to authenticated
  using (user_id = (select auth.uid()) and public.mfa_ok());

drop policy comments_insert_own on public.comments;
create policy comments_insert_own on public.comments for insert to authenticated
  with check (user_id = (select auth.uid()) and is_hidden = false and moderation_reason is null and public.mfa_ok());
drop policy comments_delete_own_or_admin on public.comments;
create policy comments_delete_own_or_admin on public.comments for delete to authenticated
  using ((user_id = (select auth.uid()) and public.mfa_ok()) or public.is_admin());

drop policy profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid()) and public.mfa_ok())
  with check (id = (select auth.uid()) and public.mfa_ok());

drop policy players_owner_update on public.players;
create policy players_owner_update on public.players for update to authenticated
  using (verified_user_id = (select auth.uid()) and public.mfa_ok())
  with check (verified_user_id = (select auth.uid()) and public.mfa_ok());
