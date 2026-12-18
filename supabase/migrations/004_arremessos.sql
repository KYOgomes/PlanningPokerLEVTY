-- =====================================================================
-- Ranking de emojis arremessados: cada arremesso vira uma linha.
-- Requer a função my_member_id() da migração 002. Pode rodar de novo.
-- =====================================================================

create table if not exists public.emoji_throws (
  id          bigint generated always as identity primary key,
  sprint_id   uuid references public.sprints(id) on delete set null,
  from_id     uuid not null references public.members(id) on delete cascade,
  to_id       uuid not null references public.members(id) on delete cascade,
  emoji       text not null check (char_length(emoji) between 1 and 16),
  created_at  timestamptz not null default now()
);

create index if not exists emoji_throws_from_idx on public.emoji_throws (from_id);
create index if not exists emoji_throws_to_idx   on public.emoji_throws (to_id);

alter table public.emoji_throws enable row level security;

drop policy if exists "team reads throws" on public.emoji_throws;
drop policy if exists "throw as myself"   on public.emoji_throws;

create policy "team reads throws" on public.emoji_throws
  for select to authenticated using (true);

-- só dá pra registrar arremesso em seu próprio nome
create policy "throw as myself" on public.emoji_throws
  for insert to authenticated with check (from_id = public.my_member_id());

-- Totais por pessoa (o app lê só isso, sem baixar todos os arremessos)
create or replace view public.emoji_throw_stats
with (security_invoker = true) as
select
  m.id as member_id,
  (select count(*) from public.emoji_throws t where t.from_id = m.id)::int as thrown,
  (select count(*) from public.emoji_throws t where t.to_id = m.id)::int   as received,
  (select t.emoji from public.emoji_throws t where t.from_id = m.id
     group by t.emoji order by count(*) desc, max(t.created_at) desc limit 1) as favorite
from public.members m;

grant select, insert on public.emoji_throws to authenticated;
grant all on public.emoji_throws to service_role;
grant select on public.emoji_throw_stats to authenticated, service_role;
