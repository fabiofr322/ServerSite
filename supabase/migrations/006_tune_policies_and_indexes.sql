-- 1) One permissive SELECT policy per role: split the "for all" admin policies into insert/update/delete,
--    so reads are evaluated by a single policy (Supabase advisor: multiple_permissive_policies).
do $$
declare t text;
begin
  foreach t in array array['seasons','photos','veterans','announcements','products','rules','faq','staff_members','vote_links'] loop
    execute format('drop policy %I on public.%I', t || '_admin_write', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (public.is_admin())', t || '_admin_insert', t);
    execute format('create policy %I on public.%I for update to authenticated using (public.is_admin()) with check (public.is_admin())', t || '_admin_update', t);
    execute format('create policy %I on public.%I for delete to authenticated using (public.is_admin())', t || '_admin_delete', t);
  end loop;
end $$;

drop policy staff_roles_super_admin_write on public.staff_roles;
create policy staff_roles_insert on public.staff_roles for insert to authenticated with check (public.is_super_admin());
create policy staff_roles_update on public.staff_roles for update to authenticated using (public.is_super_admin()) with check (public.is_super_admin());
create policy staff_roles_delete on public.staff_roles for delete to authenticated using (public.is_super_admin());

-- 2) Indexes for foreign keys that were missing one.
create index if not exists announcements_created_by_idx on public.announcements (created_by);
create index if not exists products_created_by_idx on public.products (created_by);
create index if not exists audit_log_actor_idx on public.audit_log (actor_id);
create index if not exists staff_roles_granted_by_idx on public.staff_roles (granted_by);

-- 3) Player search uses ILIKE 'abc%'. The old index (text_pattern_ops on lower()) could not serve it;
--    a trigram index does (prefix and contains searches).
create extension if not exists pg_trgm with schema extensions;
create index if not exists players_username_trgm_idx on public.players using gin (username extensions.gin_trgm_ops);
drop index if exists public.players_username_trgm_prefix_idx;
