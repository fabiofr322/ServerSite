-- =====================================================================
-- FR32SURVIVAL - CORREÇÃO DE POLÍTICAS RLS DE PERMISSÕES
-- Execute este script no SQL Editor do Supabase para destravar
-- a remoção e promoção de moderadores/administradores pelo painel.
-- =====================================================================

-- 1. Garante que seu usuário principal seja Super Admin
insert into public.user_permissions (user_id, role, email)
select id, 'super_admin', email
from auth.users
where lower(email) in ('fabioribeiro.p13@gmail.com', 'fabiofr32@gmail.com')
on conflict (user_id) do update set role = 'super_admin';

-- 2. Atualiza as políticas de RLS para serem case-insensitive e flexíveis para Super Admins

-- Leitura: Qualquer usuário autenticado
drop policy if exists "Usuários autenticados podem ver permissões" on public.user_permissions;
create policy "Usuários autenticados podem ver permissões"
  on public.user_permissions
  for select
  using (auth.role() = 'authenticated');

-- Inserção: Super Admin
drop policy if exists "Apenas Super Admin pode inserir permissões" on public.user_permissions;
create policy "Apenas Super Admin pode inserir permissões"
  on public.user_permissions
  for insert
  with check (
    lower(auth.jwt() ->> 'email') in ('fabioribeiro.p13@gmail.com', 'fabiofr32@gmail.com')
    or exists (
      select 1 from public.user_permissions p
      where p.user_id = auth.uid() and p.role = 'super_admin'
    )
  );

-- Atualização: Super Admin
drop policy if exists "Apenas Super Admin pode atualizar permissões" on public.user_permissions;
create policy "Apenas Super Admin pode atualizar permissões"
  on public.user_permissions
  for update
  using (
    lower(auth.jwt() ->> 'email') in ('fabioribeiro.p13@gmail.com', 'fabiofr32@gmail.com')
    or exists (
      select 1 from public.user_permissions p
      where p.user_id = auth.uid() and p.role = 'super_admin'
    )
  )
  with check (
    lower(auth.jwt() ->> 'email') in ('fabioribeiro.p13@gmail.com', 'fabiofr32@gmail.com')
    or exists (
      select 1 from public.user_permissions p
      where p.user_id = auth.uid() and p.role = 'super_admin'
    )
  );

-- Deleção / Remoção: Super Admin
drop policy if exists "Apenas Super Admin pode deletar permissões" on public.user_permissions;
create policy "Apenas Super Admin pode deletar permissões"
  on public.user_permissions
  for delete
  using (
    lower(auth.jwt() ->> 'email') in ('fabioribeiro.p13@gmail.com', 'fabiofr32@gmail.com')
    or exists (
      select 1 from public.user_permissions p
      where p.user_id = auth.uid() and p.role = 'super_admin'
    )
  );
