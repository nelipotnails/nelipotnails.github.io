-- =====================================================================
-- Optional: phone push notifications and automatic reminders.
-- Run after schema.sql, once the "send-push" Edge Function is deployed (README step 6).
-- Supabase → Database → Extensions: switch on pg_net and pg_cron first.
-- Replace YOUR-PROJECT and YOUR-LONG-RANDOM-SECRET below.
-- =====================================================================

-- 1) Every new in-app notification is also sent to the person's phone
create or replace function push_notification() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform net.http_post(
    url := 'https://YOUR-PROJECT.supabase.co/functions/v1/send-push',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', 'YOUR-LONG-RANDOM-SECRET'),
    body := jsonb_build_object('record', to_jsonb(new)));
  return new;
end $$;
drop trigger if exists push_notification on notifications;
create trigger push_notification after insert on notifications for each row execute function push_notification();

-- 2) Appointment reminders: every hour, for confirmed bookings inside the reminder windows set in Settings
--    (first reminder, e.g. 24 hours before; second, e.g. 2 hours before). Each is sent once.
create or replace function send_reminders() returns void language plpgsql security definer set search_path = public as $$
declare s settings;
begin
  select * into s from settings where id = 'main';
  insert into notifications (user_id, title, body, link)
  select c.user_id, 'Reminder: your appointment 💅',
         to_char(a.start_at at time zone 'Africa/Johannesburg', 'Dy DD Mon "at" HH24:MI') || ' – ' || a.service_names || '.', '/my-bookings'
  from appointments a join clients c on c.id = a.client_id
  where a.status = 'confirmed' and a.reminded_at is null and c.user_id is not null
    and a.start_at > now() and a.start_at <= now() + make_interval(hours => s.reminder_hours);
  update appointments set reminded_at = now()
  where status = 'confirmed' and reminded_at is null and start_at > now() and start_at <= now() + make_interval(hours => s.reminder_hours);

  if coalesce(s.reminder2_hours, 0) > 0 then
    insert into notifications (user_id, title, body, link)
    select c.user_id, 'See you soon 💅', 'Your appointment is at ' || to_char(a.start_at at time zone 'Africa/Johannesburg', 'HH24:MI') || ' – ' || a.service_names || '.', '/my-bookings'
    from appointments a join clients c on c.id = a.client_id
    where a.status = 'confirmed' and a.reminded2_at is null and c.user_id is not null
      and a.start_at > now() and a.start_at <= now() + make_interval(hours => s.reminder2_hours);
    update appointments set reminded2_at = now()
    where status = 'confirmed' and reminded2_at is null and start_at > now() and start_at <= now() + make_interval(hours => s.reminder2_hours);
  end if;
end $$;
select cron.schedule('nelipot-reminders', '5 * * * *', $$select send_reminders()$$);

-- 3) Every morning at 06:30: each working staff member gets their day, and clients due for a fill get a nudge.
create or replace function send_daily_messages() returns void language plpgsql security definer set search_path = public as $$
begin
  if (select staff_agenda from settings where id = 'main') then
    insert into notifications (user_id, title, body, link)
    select a.staff_id, 'Your day 🗓️', count(*) || ' appointment' || case when count(*) > 1 then 's' else '' end || ' today, first at ' ||
           to_char(min(a.start_at) at time zone 'Africa/Johannesburg', 'HH24:MI') || '.', '/calendar'
    from appointments a
    where a.status = 'confirmed' and (a.start_at at time zone 'Africa/Johannesburg')::date = (now() at time zone 'Africa/Johannesburg')::date
    group by a.staff_id;
  end if;

  insert into notifications (user_id, title, body, link)
  select c.user_id, 'Time for a fill? 💅', 'It has been ' || s.fill_weeks || ' weeks since your last visit. Book your fill in the app.', '/book'
  from clients c cross join settings s
  where s.id = 'main' and c.user_id is not null
    and (select max(start_at) from appointments a where a.client_id = c.id and a.status = 'completed' and a.service_names ~* '(fill|overlay|sculpt)')::date
        = (now() at time zone 'Africa/Johannesburg')::date - s.fill_weeks * 7
    and not exists (select 1 from appointments a where a.client_id = c.id and a.status in ('requested','confirmed') and a.start_at > now());
end $$;
select cron.schedule('nelipot-daily', '30 4 * * *', $$select send_daily_messages()$$); -- 04:30 UTC = 06:30 SAST
