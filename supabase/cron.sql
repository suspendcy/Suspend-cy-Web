-- OPSI A (disarankan untuk paket gratis): Supabase menjalankan worker orchestrator tiap menit lewat pg_cron + pg_net.
-- Aktifkan ekstensi pg_cron & pg_net di Dashboard → Database → Extensions, lalu ganti URL & secret di bawah.
-- Simpan secret di Vault agar tidak tertulis polos:
--   select vault.create_secret('ganti-dengan-CRON_SECRET', 'cron_secret');
select cron.schedule('spc-jobs-run', '* * * * *', $$
  select net.http_post(
    url     := 'https://DOMAIN-ANDA.vercel.app/api/jobs/run',
    headers := jsonb_build_object('Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret'),
                                  'Content-Type', 'application/json'),
    body    := '{}'::jsonb, timeout_milliseconds := 25000);
$$);
-- Hapus: select cron.unschedule('spc-jobs-run');
-- OPSI B: Vercel Cron (vercel.json). Paket Hobby hanya 1x/hari, jadi Opsi A lebih cocok untuk sekarang.
-- Selain cron, setiap API yang memicu event juga "menendang" worker langsung (lib/orchestrator/kick.ts), jadi job biasanya jalan dalam hitungan detik.
