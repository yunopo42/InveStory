-- Ekstre ayda bir gelir; uygulamayı ayda bir açan kullanıcı onu kaçırmasın.
-- Resend de mailleri 30 gün tutar, daha uzun beklemenin bir faydası yoktur.
-- Aynı adla kurulan görev eskisinin yerine geçer.
select cron.schedule(
  'mailbox-cleanup',
  '17 3 * * *',
  $$
    delete from public.mails where received_at < now() - interval '30 days';
    delete from public.mailboxes where last_seen_at < now() - interval '180 days';
  $$
);
