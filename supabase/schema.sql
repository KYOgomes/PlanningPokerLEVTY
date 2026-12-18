-- =====================================================================
-- Levty Planning Poker — schema do Supabase
-- Rode este arquivo inteiro no SQL Editor do seu projeto Supabase.
-- Pode rodar de novo sem problema (é idempotente).
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- Membros do time (pré-cadastrados). Cada um é "reivindicado" por uma
-- conta do Supabase Auth no momento do cadastro (com código de convite).
-- ---------------------------------------------------------------------
create table if not exists public.members (
  id          uuid primary key default gen_random_uuid(),
  full_name   text not null unique,
  nickname    text,
  user_id     uuid unique references auth.users(id) on delete set null,
  color       text not null default '#60a5fa',
  card_theme  text not null default 'levty',
  created_at  timestamptz not null default now()
);

insert into public.members (full_name, color) values
  ('Caio Gomes',     '#4ade80'),
  ('Vitor Rebula',   '#60a5fa'),
  ('Danilo Ramos',   '#f59e0b'),
  ('Gabriele Lima',  '#f472b6')
on conflict (full_name) do nothing;

-- ---------------------------------------------------------------------
-- Sprints (cada sprint é também a "sala" de votação)
-- ---------------------------------------------------------------------
create table if not exists public.sprints (
  id                uuid primary key default gen_random_uuid(),
  name              text not null,
  goal              text,
  target_points     integer,
  start_date        date,
  end_date          date,
  deck              text not null default 'fibonacci',
  status            text not null default 'active' check (status in ('active', 'closed')),
  current_story_id  uuid,
  timer_ends_at     timestamptz,
  created_by        uuid references public.members(id) on delete set null,
  created_at        timestamptz not null default now(),
  closed_at         timestamptz
);

-- Objetivos / metas da sprint (checklist)
create table if not exists public.sprint_objectives (
  id          uuid primary key default gen_random_uuid(),
  sprint_id   uuid not null references public.sprints(id) on delete cascade,
  title       text not null,
  done        boolean not null default false,
  position    integer not null default 0,
  created_at  timestamptz not null default now()
);

-- Cards (histórias) votados dentro da sprint
create table if not exists public.stories (
  id              uuid primary key default gen_random_uuid(),
  sprint_id       uuid not null references public.sprints(id) on delete cascade,
  title           text not null,
  link            text,
  status          text not null default 'pending' check (status in ('pending', 'estimated')),
  revealed        boolean not null default false,
  round           integer not null default 1,
  final_estimate  text,
  position        integer not null default 0,
  created_at      timestamptz not null default now(),
  estimated_at    timestamptz
);

do $$ begin
  alter table public.sprints
    add constraint sprints_current_story_fk
    foreign key (current_story_id) references public.stories(id) on delete set null;
exception when duplicate_object then null; end $$;

-- Votos (um por pessoa, por card, por rodada — o histórico de rodadas fica salvo)
create table if not exists public.votes (
  id          uuid primary key default gen_random_uuid(),
  sprint_id   uuid not null references public.sprints(id) on delete cascade,
  story_id    uuid not null references public.stories(id) on delete cascade,
  member_id   uuid not null references public.members(id) on delete cascade,
  round       integer not null default 1,
  value       text not null,
  created_at  timestamptz not null default now(),
  unique (story_id, member_id, round)
);

create index if not exists stories_sprint_idx    on public.stories(sprint_id, position);
create index if not exists votes_sprint_idx      on public.votes(sprint_id);
create index if not exists objectives_sprint_idx on public.sprint_objectives(sprint_id, position);

-- ---------------------------------------------------------------------
-- Segurança (RLS): só usuários logados acessam. Como contas só são
-- criadas pelo servidor com o código de convite, logado = time.
-- ---------------------------------------------------------------------
alter table public.members           enable row level security;
alter table public.sprints           enable row level security;
alter table public.sprint_objectives enable row level security;
alter table public.stories           enable row level security;
alter table public.votes             enable row level security;

drop policy if exists "team reads members"   on public.members;
drop policy if exists "member edits self"    on public.members;
create policy "team reads members" on public.members
  for select to authenticated using (true);
create policy "member edits self" on public.members
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "team full access" on public.sprints;
create policy "team full access" on public.sprints
  for all to authenticated using (true) with check (true);

drop policy if exists "team full access" on public.sprint_objectives;
create policy "team full access" on public.sprint_objectives
  for all to authenticated using (true) with check (true);

drop policy if exists "team full access" on public.stories;
create policy "team full access" on public.stories
  for all to authenticated using (true) with check (true);

drop policy if exists "team full access" on public.votes;
create policy "team full access" on public.votes
  for all to authenticated using (true) with check (true);

-- Membro só pode trocar apelido/cor/tema (não pode trocar o user_id nem o nome)
create or replace function public.members_guard() returns trigger
language plpgsql as $$
begin
  if auth.role() = 'authenticated' then
    new.user_id   := old.user_id;
    new.full_name := old.full_name;
  end if;
  return new;
end $$;

drop trigger if exists members_guard on public.members;
create trigger members_guard before update on public.members
  for each row execute function public.members_guard();

-- ---------------------------------------------------------------------
-- Permissões da API. Projetos novos do Supabase não liberam sozinhos as
-- tabelas criadas por SQL; sem isto dá "permission denied for table".
-- (A RLS acima continua valendo: só usuários logados acessam os dados.)
-- ---------------------------------------------------------------------
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated, service_role;

-- ---------------------------------------------------------------------
-- Foto de perfil + minichat: veja supabase/migrations/002_chat_e_foto.sql
-- Excluir sprint (só o Caio): veja supabase/migrations/003_excluir_sprint.sql
-- Ranking de emojis arremessados: veja supabase/migrations/004_arremessos.sql
-- "Concluir votação" (planejamento concluído): veja supabase/migrations/005_concluir_votacao.sql
-- (para instalação do zero, rode também esses arquivos, nessa ordem, depois deste).
-- ---------------------------------------------------------------------
