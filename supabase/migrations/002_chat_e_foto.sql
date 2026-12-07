-- =====================================================================
-- 002 — Foto de perfil + minichat (geral e privado)
-- Rode no SQL Editor do Supabase. Pode rodar de novo sem problema.
-- =====================================================================

-- Foto de perfil (imagem pequena já recortada pelo app, ~20 KB)
alter table public.members add column if not exists avatar_url text;

-- Qual membro é o usuário logado
create or replace function public.my_member_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.members where user_id = auth.uid()
$$;

-- Mensagens: recipient_id nulo = chat geral do time; preenchido = conversa privada
create table if not exists public.chat_messages (
  id            uuid primary key default gen_random_uuid(),
  sender_id     uuid not null references public.members(id) on delete cascade,
  recipient_id  uuid references public.members(id) on delete cascade,
  body          text not null check (char_length(body) between 1 and 2000),
  created_at    timestamptz not null default now()
);
create index if not exists chat_messages_created_idx on public.chat_messages(created_at desc);

alter table public.chat_messages enable row level security;

-- Cada um só lê o geral + as conversas privadas de que participa
drop policy if exists "read own conversations" on public.chat_messages;
create policy "read own conversations" on public.chat_messages
  for select to authenticated
  using (recipient_id is null or sender_id = public.my_member_id() or recipient_id = public.my_member_id());

-- Só envia mensagem em seu próprio nome
drop policy if exists "send as myself" on public.chat_messages;
create policy "send as myself" on public.chat_messages
  for insert to authenticated
  with check (sender_id = public.my_member_id());

grant select, insert on public.chat_messages to authenticated;
grant all on public.chat_messages to service_role;
grant execute on function public.my_member_id() to authenticated;
