-- Histórico curto de alertas enviados pelo servidor.
-- O avisador do Windows lê daqui para mostrar notificações nativas no PC,
-- mesmo com todos os navegadores fechados.
create table if not exists public.avisos (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  criado_em timestamptz not null default now(),
  titulo text not null,
  corpo text not null default '',
  demanda_id uuid,
  lembrete_id uuid,
  token uuid,
  insistente boolean not null default false
);
create index if not exists avisos_criado_idx on public.avisos (criado_em);

alter table public.avisos enable row level security;
drop policy if exists "dono le" on public.avisos;
create policy "dono le" on public.avisos for select to authenticated using (user_id = (select auth.uid()));
