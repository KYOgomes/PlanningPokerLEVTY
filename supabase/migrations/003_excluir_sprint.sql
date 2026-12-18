-- =====================================================================
-- Excluir sprint: só o Caio Gomes pode, e só enquanto ela está ativa.
-- (cards, votos e objetivos somem junto, por causa do "on delete cascade")
-- Requer a função my_member_id() da migração 002.
-- Pode rodar de novo sem problema: recria as regras do zero.
-- =====================================================================

-- O nome completo não pode ser alterado pelos usuários (trigger members_guard),
-- então serve para identificar o admin com segurança.
create or replace function public.is_sprint_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.members
    where id = public.my_member_id() and full_name = 'Caio Gomes'
  );
$$;

grant execute on function public.is_sprint_admin() to authenticated;

drop policy if exists "team full access"       on public.sprints;
drop policy if exists "team reads sprints"     on public.sprints;
drop policy if exists "team creates sprints"   on public.sprints;
drop policy if exists "team edits sprints"     on public.sprints;
drop policy if exists "creator deletes sprint" on public.sprints;
drop policy if exists "admin deletes sprint"   on public.sprints;

create policy "team reads sprints" on public.sprints
  for select to authenticated using (true);

-- quem cria fica registrado como criador (não dá pra criar "no nome" de outro)
create policy "team creates sprints" on public.sprints
  for insert to authenticated with check (created_by = public.my_member_id());

create policy "team edits sprints" on public.sprints
  for update to authenticated using (true) with check (true);

create policy "admin deletes sprint" on public.sprints
  for delete to authenticated
  using (public.is_sprint_admin() and status = 'active');
