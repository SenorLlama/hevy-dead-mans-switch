-- Calls the app once a minute. Set the address first:
--   insert into app_config values ('sweep_url', 'https://YOUR-APP.vercel.app/api/sweep')
--   on conflict (key) do update set value = excluded.value;
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule('sweep', '* * * * *', $$
  select net.http_post(
    url := (select value from public.app_config where key = 'sweep_url'),
    headers := jsonb_build_object('content-type', 'application/json',
      'x-sweep-secret', (select value from public.app_config where key = 'sweep_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000)
  where exists (select 1 from public.app_config where key = 'sweep_url')
$$);

-- The run history grows by 1,440 rows a day otherwise.
select cron.schedule('sweep-history', '17 4 * * *',
  $$delete from cron.job_run_details where end_time < now() - interval '3 days'$$);
