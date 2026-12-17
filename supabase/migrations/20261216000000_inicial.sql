-- =========================================================
-- Fluxo — Agenda de Demandas · schema inicial
-- Rode no Supabase: SQL Editor > New query > colar > Run
-- (ou: npx supabase db push)
-- =========================================================

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- ---------- Projetos ----------
create table if not exists public.projetos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null,
  area text not null check (area in ('pessoal','profissional')),
  cor text not null default '#8b5cf6',
  criado_em timestamptz not null default now()
);

-- ---------- Demandas ----------
create table if not exists public.demandas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  titulo text not null,
  notas text not null default '',
  area text not null default 'pessoal' check (area in ('pessoal','profissional')),
  projeto_id uuid references public.projetos on delete set null,
  prioridade smallint not null default 4 check (prioridade between 1 and 4),
  status text not null default 'inbox' check (status in ('inbox','a_fazer','fazendo','aguardando','feito')),
  importante boolean not null default false,
  prazo timestamptz,
  inicio timestamptz,
  duracao_min integer not null default 30,
  recorrencia text check (recorrencia in ('diaria','dias_uteis','semanal','mensal')),
  subtarefas jsonb not null default '[]'::jsonb,
  concluida_em timestamptz,
  criada_em timestamptz not null default now()
);
create index if not exists demandas_user_idx on public.demandas (user_id, status);

-- ---------- Lembretes ----------
create table if not exists public.lembretes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  demanda_id uuid not null references public.demandas on delete cascade,
  quando timestamptz not null,
  insistente boolean not null default false,
  intervalo_min integer not null default 5 check (intervalo_min >= 1),
  enviado_em timestamptz,
  confirmado boolean not null default false,
  tentativas integer not null default 0,
  token uuid not null default gen_random_uuid() -- usado pelos botões da notificação
);
create index if not exists lembretes_pendentes_idx on public.lembretes (quando) where not confirmado;

-- ---------- Aparelhos que recebem push ----------
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  criado_em timestamptz not null default now()
);

-- ---------- Preferências ----------
create table if not exists public.preferencias (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  resumo_manha time not null default '07:30',
  resumo_noite time not null default '20:00',
  timezone text not null default 'America/Sao_Paulo',
  silencio_inicio time not null default '22:30',
  silencio_fim time not null default '07:00',
  silencio_fds_profissional boolean not null default true,
  ultimo_resumo_manha date,
  ultimo_resumo_noite date
);

-- ---------- Segurança: cada um só vê o que é seu ----------
alter table public.projetos enable row level security;
alter table public.demandas enable row level security;
alter table public.lembretes enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.preferencias enable row level security;

do $$
declare t text;
begin
  foreach t in array array['projetos','demandas','lembretes','push_subscriptions','preferencias'] loop
    execute format('drop policy if exists "dono" on public.%I', t);
    execute format(
      'create policy "dono" on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))',
      t);
  end loop;
end $$;

-- ---------- Tempo real (sincroniza PC <-> celular) ----------
do $$
begin
  alter publication supabase_realtime add table public.demandas;
exception when duplicate_object then null; end $$;
do $$
begin
  alter publication supabase_realtime add table public.lembretes;
exception when duplicate_object then null; end $$;
