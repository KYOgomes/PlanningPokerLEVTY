# Levty Planning Poker 🃏

Planning poker do time: salas por sprint, votação em tempo real, contagem 3‑2‑1 com as cartas girando,
emojis arremessáveis, metas da sprint e histórico completo de cards e votos.

**Stack:** Next.js 16 (Vercel) + Supabase (Auth, Postgres e Realtime). Sem bibliotecas de UI/animação —
tudo em CSS + Web Animations API para ficar leve.

## Funcionalidades

- **Login com e-mail/senha (Supabase Auth)** e **criação de conta só com o código de convite** (`TEAM_INVITE_CODE`).
  No cadastro a pessoa escolhe quem é (Caio Gomes, Vitor Rebula, Danilo Ramos, Gabriele Lima) e o apelido da sala.
- **Sprint = sala**. Cada sprint tem nome, meta, objetivos (checklist), meta de pontos, datas e baralho.
- **Baralhos:** Fibonacci, Zoológico 🐜→🐳, Escala do Caos 😎→💀, Nível de Fome 🍬→🦃, Camisetas.
- **Temas de carta (por pessoa):** Levty Escuro, Clássico, Carnaval, Cassino Retrô, Neon, Natal.
  Todos na sala veem sua carta com o seu tema.
- **Votação:** qualquer um revela → contagem 3‑2‑1 → as cartas giram. Resultado com distribuição, média,
  % de acordo, confete quando todo mundo concorda, e “Salvar estimativa e ir pro próximo”.
- **Cards por nome** (ex.: `LEV-123 Login com Google`), com link opcional. Cole vários de uma vez (um por linha).
  Rodadas de revotação ficam salvas.
- **Arremessar emojis** 🍅👏🚀: passe o mouse (ou toque) na carta de alguém.
- **Convidar:** o time todo já aparece na lista com status online/onde está; quem está online recebe o
  convite na hora (e notificação do navegador, se ativada).
- **Timer compartilhado**, **histórico** com busca por nome do card, gráfico de pontos por sprint
  e **exportação CSV**.

## Configuração

### 1. Supabase

1. Crie um projeto em [supabase.com](https://supabase.com).
2. **SQL Editor** → cole e rode o arquivo [`supabase/schema.sql`](supabase/schema.sql)
   (cria tabelas, segurança/RLS e os 4 membros do time).
3. **Authentication → Sign In / Providers → Email**: deixe o provider Email ligado e
   **desligue “Allow new users to sign up”**. Assim, contas só são criadas pelo app, com o código de convite.
   (Também pode desligar “Confirm email” — o app já cria as contas confirmadas.)
4. **Project Settings → API Keys**: copie a chave *publishable* (`sb_publishable_…`) e a *secret* (`sb_secret_…`).
   A URL do projeto fica em **Project Settings → Data API** (`https://<ref>.supabase.co`).

### 2. Rodar local

```bash
cp .env.example .env.local   # preencha as variáveis
npm install
npm run dev                  # http://localhost:3000
```

### 3. Deploy na Vercel

1. Suba o projeto para um repositório no GitHub e importe na Vercel.
2. Em **Settings → Environment Variables**, cadastre as 4 variáveis do `.env.example`.
3. Deploy. Mande a URL + o código de convite para o time criar as contas.

## Dicas

- Esqueceram a senha? No Supabase: **Authentication → Users** → “Send password recovery” ou redefina manualmente.
- Para trocar a pessoa ligada a uma conta: tabela `members`, coluna `user_id`.
- Para adicionar alguém novo ao time: `insert into members (full_name, color) values ('Nome Sobrenome', '#a78bfa');`
