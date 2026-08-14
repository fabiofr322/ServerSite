-- =====================================================================
-- FR32SURVIVAL - CORREÇÃO DEFINITIVA DE PERMISSÕES & REMOÇÃO DE ADMINS
-- Execute este script no SQL Editor do Supabase para destravar 
-- a remoção e promoção de moderadores/administradores pelo painel.
-- =====================================================================

-- 1. Garante que seu usuário principal seja Super Admin
insert into public.user_permissions (user_id, role, email)
select id, 'super_admin', email
from auth.users
where lower(email) in ('fabioribeiro.p13@gmail.com', 'fabiofr32@gmail.com')
on conflict (user_id) do update set role = 'super_admin';

-- 2. Stored Procedure segura para alterar ou remover cargos (SECURITY DEFINER)
-- Isso resolve 100% o problema do RLS bloquear a exclusão silenciosamente.
create or replace function public.set_user_role(target_user_id uuid, new_role text)
returns boolean as $$
declare
  caller_email text;
  caller_is_super boolean;
  target_email text;
begin
  -- Identifica o e-mail do autor da chamada
  select email into caller_email from auth.users where id = auth.uid();
  
  -- Verifica se quem está executando é Super Admin
  select exists (
    select 1 from public.user_permissions
    where user_id = auth.uid() and role = 'super_admin'
  ) into caller_is_super;

  if not (caller_is_super or lower(caller_email) in ('fabioribeiro.p13@gmail.com', 'fabiofr32@gmail.com')) then
    raise exception 'Acesso negado: Apenas o Super Admin pode alterar cargos.';
  end if;

  -- Identifica o e-mail do usuário alvo
  select email into target_email from auth.users where id = target_user_id;

  -- Impede rebaixar o Super Admin principal
  if (lower(target_email) in ('fabioribeiro.p13@gmail.com', 'fabiofr32@gmail.com')) then
    raise exception 'O Super Admin principal não pode ser rebaixado.';
  end if;

  if new_role = 'admin' then
    insert into public.user_permissions (user_id, role, email)
    values (target_user_id, 'admin', target_email)
    on conflict (user_id) do update set role = 'admin', email = target_email;
  elsif new_role = 'super_admin' then
    insert into public.user_permissions (user_id, role, email)
    values (target_user_id, 'super_admin', target_email)
    on conflict (user_id) do update set role = 'super_admin', email = target_email;
  else
    -- Se for qualquer outro valor (ex: 'player' ou remoção), deleta a permissão
    delete from public.user_permissions where user_id = target_user_id;
  end if;

  return true;
end;
$$ language plpgsql security definer set search_path = public, auth;

-- 3. Atualiza as políticas de RLS para serem flexíveis e seguras
alter table public.user_permissions enable row level security;

drop policy if exists "Usuários autenticados podem ver permissões" on public.user_permissions;
create policy "Usuários autenticados podem ver permissões"
  on public.user_permissions
  for select
  using (auth.role() = 'authenticated');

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
