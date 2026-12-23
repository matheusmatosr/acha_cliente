-- Agendador do Acha Cliente: chama a API a cada minuto para enviar a fila
-- de e-mails e rodar as buscas agendadas.
-- Cole no Supabase > SQL Editor, troque os 2 valores e clique em Run.

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Remove um agendamento antigo com o mesmo nome (pode rodar este arquivo de novo).
select cron.unschedule(jobid) from cron.job where jobname = 'acha-cliente-fila';

select cron.schedule(
  'acha-cliente-fila',
  '* * * * *',
  $$
  select net.http_post(
    url := 'https://SUA-API.vercel.app/api/cron/process',   -- troque pela URL do backend
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer SEU_CRON_SECRET'               -- o mesmo valor de CRON_SECRET na Vercel
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  );
  $$
);

-- Para conferir as últimas execuções:
-- select * from cron.job_run_details order by start_time desc limit 10;
-- Para desligar:
-- select cron.unschedule('acha-cliente-fila');
