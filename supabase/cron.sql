-- =========================================================
-- Agenda a verificação de lembretes A CADA MINUTO (grátis, roda dentro do Supabase)
-- Antes de rodar, troque:
--   SEU_PROJECT_REF  -> o "Reference ID" do projeto (Project Settings > General)
--   SEU_CRON_SECRET  -> o mesmo valor que você definiu no secret CRON_SECRET das funções
-- =========================================================

select cron.unschedule('fluxo-lembretes') where exists (select 1 from cron.job where jobname = 'fluxo-lembretes');

select cron.schedule(
  'fluxo-lembretes',
  '* * * * *',
  $$
  select net.http_post(
    url := 'https://SEU_PROJECT_REF.supabase.co/functions/v1/enviar-lembretes',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', 'SEU_CRON_SECRET'),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  );
  $$
);

-- Limpeza semanal do histórico do cron e das respostas HTTP (mantém o banco leve no plano grátis)
select cron.unschedule('fluxo-limpeza') where exists (select 1 from cron.job where jobname = 'fluxo-limpeza');
select cron.schedule(
  'fluxo-limpeza',
  '0 4 * * 0',
  $$
  delete from cron.job_run_details where end_time < now() - interval '3 days';
  delete from net._http_response where created < now() - interval '1 day';
  delete from public.avisos where criado_em < now() - interval '3 days';
  $$
);
