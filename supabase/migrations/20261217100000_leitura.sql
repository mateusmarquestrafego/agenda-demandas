-- =========================================================
-- App "Minha leitura" (repo minha-leitura) · usa o mesmo projeto e o mesmo usuário do Fluxo
-- =========================================================

create table if not exists public.leitura_livros (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null,
  dados jsonb not null,
  atualizado_em timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.leitura_metas (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  dados jsonb not null default '{}'::jsonb,
  atualizado_em timestamptz not null default now()
);

alter table public.leitura_livros enable row level security;
alter table public.leitura_metas enable row level security;

drop policy if exists "dono" on public.leitura_livros;
create policy "dono" on public.leitura_livros for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "dono" on public.leitura_metas;
create policy "dono" on public.leitura_metas for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
