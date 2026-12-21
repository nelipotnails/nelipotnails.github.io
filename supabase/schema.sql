-- =====================================================================
-- Nelipot Nails and Beauty – Supabase database (run once in Supabase → SQL Editor)
-- People: owner (Karin), staff (with a role such as co-owner, accountant, secretary,
-- nail technician, make-up artist, beautician) and customers (clients).
-- =====================================================================
create extension if not exists pgcrypto;

-- ---------- people & roles ----------
create table if not exists roles (key text primary key, id text generated always as (key) stored, name text not null, perms text[] default '{}', sort int default 0);
create table if not exists profiles (
  id uuid primary key references auth.users on delete cascade,
  email text, role text not null default 'customer' check (role in ('owner','staff','customer')),
  staff_role text references roles(key) on update cascade, title text default '', departments text[] default '{}',
  commission_pct numeric default 0, retail_commission_pct numeric default 0,
  full_name text, phone text, bio text default '', photo_path text default '', color text default '#2ec4b6', active boolean default true,
  created_at timestamptz default now()
);
create table if not exists settings (id text primary key default 'main', business_name text, owner_name text, tagline text, phone text, whatsapp text,
  instagram text, instagram_url text, tiktok text, email text, address text, price_list_visible boolean default true, price_list_title text, price_list_footer text,
  watermark_text text, slot_step int default 30, booking_lead_hours int default 2, booking_days_ahead int default 60,
  cancellation_policy text, deposit_note text, payment_link text, loyalty_every int default 10, loyalty_reward text, fill_weeks int default 3,
  announcement text, aftercare text, onedrive_folder text default 'Nelipot Nails and Beauty', permissions jsonb default '{}'::jsonb,
  departments text[], indemnity_text text, indemnity_version int default 1, questionnaire jsonb,
  trading_name text, vat_registered boolean default false, vat_number text default '', vat_rate numeric default 15, expense_categories text[],
  home_office_pct numeric default 0, vehicle_rate_per_km numeric default 0, invoice_footer text, bank_details text default '',
  next_invoice_no int default 1, next_receipt_no int default 1, next_quote_no int default 1, financial_year_start_month int default 3,
  travel_fee_base numeric default 0, travel_fee_per_km numeric default 0, travel_free_km numeric default 0, travel_buffer_min int default 30,
  referral_reward_value numeric default 50, google_review_link text default '', review_prompt boolean default true,
  last_backup_at timestamptz, auto_backup boolean default true,
  reminder_hours int default 24, reminder2_hours int default 2, staff_agenda boolean default true,
  reminder_text text default 'Hi {name}! Just a reminder of your appointment at Nelipot Nails and Beauty on {when} for {services}. Reply here if you need to change it. See you soon!',
  created_at timestamptz default now());
create table if not exists clients (id uuid primary key default gen_random_uuid(), user_id uuid unique references auth.users on delete set null,
  full_name text not null, phone text, email text, birthday date, address text default '', allergies text default '', preferences text default '',
  patch_test_on date, popia_consent boolean default false, marketing_opt_in boolean default false,
  referral_code text unique default upper(substr(md5(gen_random_uuid()::text), 1, 6)), referred_by uuid references clients on delete set null,
  created_at timestamptz default now());
-- Karin's private notes on a client (customers cannot read these)
create table if not exists client_notes (id uuid primary key references clients on delete cascade, notes text default '');
create table if not exists indemnities (id uuid primary key default gen_random_uuid(), client_id uuid references clients on delete cascade,
  version int not null, signer_name text not null, signature_path text default '', answers jsonb default '{}'::jsonb,
  captured_by uuid references profiles, accepted_at timestamptz default now());

-- ---------- services & bookings ----------
create table if not exists services (id uuid primary key default gen_random_uuid(), department text default 'Nails', category text, name text not null,
  price_from numeric, price_to numeric, price_text text default '', note text default '', duration_min int default 60, is_addon boolean default false,
  mobile boolean default false, active boolean default true, sort int default 0, created_at timestamptz default now());
create table if not exists availability_rules (id uuid primary key default gen_random_uuid(), staff_id uuid references profiles on delete cascade,
  weekday int check (weekday between 0 and 6), start_time text, end_time text, created_at timestamptz default now());
create table if not exists availability_exceptions (id uuid primary key default gen_random_uuid(), staff_id uuid references profiles on delete cascade,
  date date, closed boolean default true, start_time text, end_time text, note text default '', created_at timestamptz default now());
create table if not exists group_bookings (id uuid primary key default gen_random_uuid(), client_id uuid references clients on delete cascade,
  event_type text, event_date date, ready_by text, location text default 'salon', address text default '', distance_km numeric default 0,
  people jsonb default '[]'::jsonb, notes text default '', status text default 'requested' check (status in ('requested','planned','confirmed','declined','cancelled','completed')),
  quote_total numeric default 0, created_at timestamptz default now());
create table if not exists appointments (id uuid primary key default gen_random_uuid(), client_id uuid references clients on delete cascade,
  staff_id uuid references profiles, service_ids uuid[] default '{}', service_names text, start_at timestamptz not null, end_at timestamptz not null,
  status text not null default 'requested' check (status in ('requested','confirmed','declined','cancelled','completed','no_show')),
  customer_note text default '', owner_note text default '', design_ref_path text, special_id uuid, price numeric default 0,
  location text default 'salon' check (location in ('salon','client')), address text default '', distance_km numeric default 0, travel_fee numeric default 0,
  group_id uuid references group_bookings on delete set null, person_name text default '', client_package_id uuid,
  reviewed boolean default false, reminded_at timestamptz, reminded2_at timestamptz, created_at timestamptz default now());
create table if not exists waitlist (id uuid primary key default gen_random_uuid(), client_id uuid references clients on delete cascade,
  date date not null, service_ids uuid[] default '{}', service_names text default '', staff_id uuid references profiles, time_from text default '', time_to text default '',
  note text default '', status text default 'waiting' check (status in ('waiting','notified','booked','removed')), created_at timestamptz default now());

-- ---------- money ----------
create table if not exists vouchers (id uuid primary key default gen_random_uuid(), code text unique not null, value numeric not null, balance numeric not null,
  client_id uuid references clients on delete set null, recipient_name text default '', source text default 'sold' check (source in ('sold','referral','gift')),
  expires_on date, note text default '', created_at timestamptz default now());
create table if not exists package_templates (id uuid primary key default gen_random_uuid(), name text not null, service_id uuid references services on delete set null,
  sessions int not null default 5, price numeric not null, valid_days int default 180, description text default '', active boolean default true, created_at timestamptz default now());
create table if not exists client_packages (id uuid primary key default gen_random_uuid(), client_id uuid references clients on delete cascade,
  template_id uuid references package_templates on delete set null, name text, service_id uuid, sessions_total int, sessions_left int, price numeric,
  expires_on date, created_at timestamptz default now());
create table if not exists sales (id uuid primary key default gen_random_uuid(), client_id uuid references clients on delete set null, appointment_id uuid references appointments on delete set null,
  items jsonb default '[]'::jsonb, total numeric not null, staff_id uuid references profiles, created_at timestamptz default now());
-- every rand received or paid back. kind: payment (services), deposit, tip, refund, retail, voucher_sale, package_sale, other_income
create table if not exists payments (id uuid primary key default gen_random_uuid(), appointment_id uuid references appointments on delete set null,
  client_id uuid references clients on delete set null, amount numeric not null, method text,
  kind text default 'payment' check (kind in ('payment','deposit','tip','refund','retail','voucher_sale','package_sale','other_income')),
  sale_id uuid references sales on delete set null, voucher_id uuid references vouchers on delete set null, client_package_id uuid references client_packages on delete set null,
  group_id uuid references group_bookings on delete set null, document_id uuid, recorded_by uuid references profiles, note text default '', created_at timestamptz default now());
create table if not exists expenses (id uuid primary key default gen_random_uuid(), date date not null default current_date, category text not null, supplier text default '',
  description text default '', amount numeric not null, vat_amount numeric default 0, method text default 'EFT', paid boolean default true, due_date date,
  receipt_path text default '', recurring text default 'none' check (recurring in ('none','monthly')), purchase_id uuid, commission_staff_id uuid,
  created_by uuid references profiles, created_at timestamptz default now());
create table if not exists purchases (id uuid primary key default gen_random_uuid(), date date not null default current_date, supplier text default '', invoice_no text default '',
  items jsonb default '[]'::jsonb, total numeric not null, vat_amount numeric default 0, paid boolean default true, receipt_path text default '',
  expense_id uuid references expenses on delete set null, created_by uuid references profiles, created_at timestamptz default now());
create table if not exists cashups (id uuid primary key default gen_random_uuid(), date date not null, expected numeric, counted numeric, difference numeric, note text default '',
  created_by uuid references profiles, created_at timestamptz default now());
create table if not exists logbook (id uuid primary key default gen_random_uuid(), date date not null, from_place text, to_place text, purpose text default '', km numeric not null,
  business boolean default true, created_by uuid references profiles, created_at timestamptz default now());
create table if not exists commission_payments (id uuid primary key default gen_random_uuid(), staff_id uuid references profiles, period_from date, period_to date,
  amount numeric, expense_id uuid references expenses on delete set null, created_at timestamptz default now());
create table if not exists documents (id uuid primary key default gen_random_uuid(), type text check (type in ('invoice','receipt','quote')), number text not null,
  client_id uuid references clients on delete set null, appointment_id uuid, group_id uuid, sale_id uuid, lines jsonb default '[]'::jsonb, subtotal numeric default 0,
  vat_amount numeric default 0, total numeric default 0, status text default 'issued' check (status in ('issued','paid','accepted','declined','void')),
  valid_until date, note text default '', created_by uuid references profiles, created_at timestamptz default now());

-- ---------- gallery, chat, marketing ----------
create table if not exists albums (id uuid primary key default gen_random_uuid(), name text not null, sort int default 0, created_at timestamptz default now());
create table if not exists media (id uuid primary key default gen_random_uuid(), album_id uuid references albums on delete set null, client_id uuid references clients on delete set null,
  staff_id uuid references profiles on delete set null, -- the worker who did this work (their portfolio)
  type text check (type in ('photo','video')), ext text, path text not null, thumb_path text, before_path text, caption text default '', services text default '',
  visibility text default 'public' check (visibility in ('public','client')), uploaded_by uuid references profiles, backed_up boolean default false,
  created_at timestamptz default now());
create table if not exists comments (id uuid primary key default gen_random_uuid(), media_id uuid references media on delete cascade, user_id uuid references auth.users on delete set null,
  author_name text, body text not null, status text default 'pending' check (status in ('pending','approved','rejected')), created_at timestamptz default now());
create table if not exists reviews (id uuid primary key default gen_random_uuid(), client_id uuid references clients on delete cascade, appointment_id uuid references appointments on delete set null,
  staff_id uuid references profiles, user_id uuid references auth.users on delete set null, author_name text, rating int check (rating between 1 and 5), body text default '',
  status text default 'pending' check (status in ('pending','approved','rejected')), created_at timestamptz default now());
create table if not exists referrals (id uuid primary key default gen_random_uuid(), referrer_id uuid references clients on delete cascade, referred_id uuid unique references clients on delete cascade,
  status text default 'pending' check (status in ('pending','rewarded')), voucher_id uuid references vouchers on delete set null, created_at timestamptz default now());
create table if not exists messages (id uuid primary key default gen_random_uuid(), client_id uuid references clients on delete cascade, sender text check (sender in ('customer','staff')),
  sender_id uuid, body text default '', image_path text, read_at timestamptz, created_at timestamptz default now());
create table if not exists qualifications (id uuid primary key default gen_random_uuid(), staff_id uuid references profiles on delete cascade, title text, institution text, year text, description text default '',
  cert_path text default '', sort int default 0, created_at timestamptz default now());
create table if not exists specials (id uuid primary key default gen_random_uuid(), title text, description text, price_text text, image_path text default '',
  valid_from date, valid_to date, active boolean default true, service_id uuid references services on delete set null, created_at timestamptz default now());
create table if not exists broadcasts (id uuid primary key default gen_random_uuid(), title text, body text, link text default '', audience jsonb default '{}'::jsonb,
  sent_count int default 0, created_by uuid references profiles, created_at timestamptz default now());
create table if not exists notifications (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users on delete cascade, title text, body text,
  link text, read boolean default false, created_at timestamptz default now());
create table if not exists device_tokens (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users on delete cascade, token text unique, platform text,
  created_at timestamptz default now());
create table if not exists backup_log (id uuid primary key default gen_random_uuid(), media_id uuid references media on delete cascade, path text, ok boolean, created_at timestamptz default now());

-- ---------- stock ----------
create table if not exists stock_items (id uuid primary key default gen_random_uuid(), name text not null, brand text default '', category text default '',
  unit text default 'each', qty numeric default 0, min_qty numeric default 1, reorder_qty numeric default 1, supplier text default '', supplier_contact text default '',
  cost numeric, sell_price numeric, retail boolean default false, notes text default '', active boolean default true, created_at timestamptz default now());
create table if not exists stock_moves (id uuid primary key default gen_random_uuid(), item_id uuid references stock_items on delete cascade, change numeric not null,
  reason text default '', by_user uuid references profiles, created_at timestamptz default now());
create table if not exists order_items (id uuid primary key default gen_random_uuid(), item_id uuid references stock_items on delete set null, name text not null,
  qty numeric default 1, supplier text default '', status text default 'to_order' check (status in ('to_order','ordered','received')), note text default '',
  ordered_at timestamptz, received_at timestamptz, created_at timestamptz default now());

-- ---------- helper functions ----------
create or replace function my_role() returns text language sql stable security definer set search_path = public as
  $$ select coalesce((select role from profiles where id = auth.uid()), 'anon') $$;
create or replace function is_owner() returns boolean language sql stable as $$ select my_role() = 'owner' $$;
create or replace function is_staff() returns boolean language sql stable as $$ select my_role() in ('owner','staff') $$;
-- capability from the staff member's role (Karin always has every capability)
create or replace function has_cap(cap text) returns boolean language sql stable security definer set search_path = public as $$
  select my_role() = 'owner' or exists (select 1 from profiles p join roles r on r.key = p.staff_role
    where p.id = auth.uid() and p.role = 'staff' and p.active and cap = any(r.perms))
$$;
create or replace function my_client_id() returns uuid language sql stable security definer set search_path = public as
  $$ select id from clients where user_id = auth.uid() $$;
-- Karin's visibility settings: public < clients < staff
create or replace function perm_ok(section text, def text) returns boolean language sql stable security definer set search_path = public as $$
  select (case my_role() when 'owner' then 2 when 'staff' then 2 when 'customer' then 1 else 0 end)
      >= (case coalesce((select permissions->>section from settings where id = 'main'), def)
            when 'public' then 0 when 'clients' then 1 else 2 end)
$$;

-- New sign-up -> profile + client record (links to an existing client card with the same email; records a referral code)
create or replace function handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
declare cid uuid; ref uuid;
begin
  insert into profiles (id, email, role, full_name, phone)
  values (new.id, new.email, 'customer', coalesce(new.raw_user_meta_data->>'full_name', new.email), new.raw_user_meta_data->>'phone')
  on conflict (id) do nothing;
  select id into ref from clients where referral_code = upper(nullif(new.raw_user_meta_data->>'referral_code', ''));
  select id into cid from clients where lower(email) = lower(new.email) and user_id is null limit 1;
  if cid is not null then
    update clients set user_id = new.id, popia_consent = coalesce((new.raw_user_meta_data->>'popia_consent')::boolean, false),
      marketing_opt_in = coalesce((new.raw_user_meta_data->>'marketing_opt_in')::boolean, false) where id = cid;
  else
    insert into clients (user_id, full_name, email, phone, birthday, popia_consent, marketing_opt_in, referred_by)
    values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.email), new.email, new.raw_user_meta_data->>'phone',
            nullif(new.raw_user_meta_data->>'birthday','')::date, coalesce((new.raw_user_meta_data->>'popia_consent')::boolean, false),
            coalesce((new.raw_user_meta_data->>'marketing_opt_in')::boolean, false), ref)
    returning id into cid;
    if ref is not null and ref <> cid then insert into referrals (referrer_id, referred_id) values (ref, cid) on conflict do nothing; end if;
  end if;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- Only someone with the "team" capability changes roles; nobody can make themselves owner
create or replace function guard_profile() returns trigger language plpgsql as $$
begin
  if auth.uid() is null then return new; end if;
  if (new.role is distinct from old.role or new.staff_role is distinct from old.staff_role or new.commission_pct is distinct from old.commission_pct
      or new.retail_commission_pct is distinct from old.retail_commission_pct or new.active is distinct from old.active) and not has_cap('team') then
    raise exception 'Only the owner or someone allowed to manage the team can change roles';
  end if;
  if new.role = 'owner' and old.role <> 'owner' and not is_owner() then raise exception 'Only the owner can make another owner'; end if;
  return new;
end $$;
drop trigger if exists guard_profile on profiles;
create trigger guard_profile before update on profiles for each row execute function guard_profile();

-- Confirming or declining needs the bookings_confirm capability
create or replace function guard_appointment() returns trigger language plpgsql as $$
begin
  if new.status is distinct from old.status and new.status in ('confirmed','declined') and not has_cap('bookings_confirm') then
    raise exception 'You are not allowed to confirm or decline bookings';
  end if;
  return new;
end $$;
drop trigger if exists guard_appointment on appointments;
create trigger guard_appointment before update on appointments for each row execute function guard_appointment();

-- Waiting list: when a booking is cancelled or declined, tell clients waiting for that day
create or replace function notify_waitlist() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status in ('cancelled','declined') and old.status in ('requested','confirmed') then
    insert into notifications (user_id, title, body, link)
      select c.user_id, 'A spot opened up! 🎉', 'There is now space on ' || to_char(new.start_at at time zone 'Africa/Johannesburg', 'Dy DD Mon HH24:MI') || '. Book it before it goes.', '/book'
      from waitlist w join clients c on c.id = w.client_id
      where w.status = 'waiting' and w.date = (new.start_at at time zone 'Africa/Johannesburg')::date and c.user_id is not null;
    update waitlist set status = 'notified' where status = 'waiting' and date = (new.start_at at time zone 'Africa/Johannesburg')::date;
  end if;
  return new;
end $$;
drop trigger if exists notify_waitlist on appointments;
create trigger notify_waitlist after update on appointments for each row execute function notify_waitlist();

-- Busy times for booking (times only, no client details)
create or replace function busy_slots("from" timestamptz, "to" timestamptz)
returns table (staff_id uuid, start_at timestamptz, end_at timestamptz) language sql stable security definer set search_path = public as
  $$ select staff_id, start_at, end_at from appointments where status in ('requested','confirmed') and start_at < "to" and end_at > "from" $$;

-- Customer actions
create or replace function cancel_my_appointment(appt uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  update appointments set status = 'cancelled' where id = appt and client_id = my_client_id() and status in ('requested','confirmed');
end $$;
create or replace function mark_thread_read(thread uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if has_cap('chat') then update messages set read_at = now() where client_id = thread and sender = 'customer' and read_at is null;
  elsif thread = my_client_id() then update messages set read_at = now() where client_id = thread and sender = 'staff' and read_at is null;
  end if;
end $$;
-- Tells the owner (and anyone with the capability) about client activity
create or replace function notify_staff(t text, b text, l text) returns void language sql security definer set search_path = public as $$
  insert into notifications (user_id, title, body, link)
  select p.id, t, b, l from profiles p left join roles r on r.key = p.staff_role
  where p.role = 'owner' or (p.role = 'staff' and p.active and (r.perms && array['bookings_confirm','chat','moderate']))
$$;
-- Next number for an invoice / receipt / quote (INV-0001, REC-0001, QUO-0001)
create or replace function next_doc_number(doc text) returns text language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not (has_cap('till') or has_cap('books_edit') or has_cap('vouchers') or has_cap('bookings_manage')) then raise exception 'Not allowed'; end if;
  if doc = 'invoice' then update settings set next_invoice_no = next_invoice_no + 1 where id = 'main' returning next_invoice_no - 1 into n; return 'INV-' || lpad(n::text, 4, '0');
  elsif doc = 'receipt' then update settings set next_receipt_no = next_receipt_no + 1 where id = 'main' returning next_receipt_no - 1 into n; return 'REC-' || lpad(n::text, 4, '0');
  else update settings set next_quote_no = next_quote_no + 1 where id = 'main' returning next_quote_no - 1 into n; return 'QUO-' || lpad(n::text, 4, '0'); end if;
end $$;
-- Use a gift voucher at the till
create or replace function redeem_voucher(voucher_code text, amount numeric) returns vouchers language plpgsql security definer set search_path = public as $$
declare v vouchers;
begin
  if not has_cap('till') then raise exception 'Not allowed'; end if;
  select * into v from vouchers where code = upper(voucher_code) for update;
  if v.id is null then raise exception 'Voucher not found'; end if;
  if v.expires_on is not null and v.expires_on < current_date then raise exception 'This voucher has expired'; end if;
  if amount > v.balance then raise exception 'Voucher balance is only R%', v.balance; end if;
  update vouchers set balance = balance - amount where id = v.id returning * into v;
  return v;
end $$;
-- Use one session of a client's package
create or replace function use_package_session(pkg uuid) returns client_packages language plpgsql security definer set search_path = public as $$
declare p client_packages;
begin
  if not has_cap('till') then raise exception 'Not allowed'; end if;
  update client_packages set sessions_left = sessions_left - 1 where id = pkg and sessions_left > 0 and (expires_on is null or expires_on >= current_date) returning * into p;
  if p.id is null then raise exception 'No sessions left on this package'; end if;
  return p;
end $$;
-- Referral reward when the referred client's first visit is completed
create or replace function apply_referral_reward(referred uuid) returns void language plpgsql security definer set search_path = public as $$
declare r referrals; val numeric; v vouchers; uid uuid;
begin
  if not has_cap('till') then return; end if;
  select * into r from referrals where referred_id = referred and status = 'pending';
  if r.id is null then return; end if;
  select referral_reward_value into val from settings where id = 'main';
  insert into vouchers (code, value, balance, client_id, source, expires_on, note)
    values ('REF' || upper(substr(md5(gen_random_uuid()::text), 1, 5)), val, val, r.referrer_id, 'referral', current_date + 180, 'Thank you for referring a friend')
    returning * into v;
  update referrals set status = 'rewarded', voucher_id = v.id where id = r.id;
  select user_id into uid from clients where id = r.referrer_id;
  if uid is not null then insert into notifications (user_id, title, body, link) values (uid, 'You earned a reward! 🎁', 'Your friend had their first visit – here is a R' || val || ' voucher.', '/wallet'); end if;
end $$;
-- Commission for the signed-in staff member (services and retail they did), for a period
create or replace function my_commission("from" date, "to" date) returns table (services numeric, retail numeric, commission numeric) language sql stable security definer set search_path = public as $$
  with me as (select * from profiles where id = auth.uid()),
  s as (select coalesce(sum(p.amount), 0) v from payments p join appointments a on a.id = p.appointment_id
        where a.staff_id = auth.uid() and p.kind in ('payment','deposit') and p.method not in ('Voucher','Package') and p.created_at::date between "from" and "to"),
  r as (select coalesce(sum(p.amount), 0) v from payments p join sales x on x.id = p.sale_id where x.staff_id = auth.uid() and p.kind = 'retail' and p.created_at::date between "from" and "to")
  select s.v, r.v, round(s.v * me.commission_pct / 100 + r.v * me.retail_commission_pct / 100, 2) from s, r, me
$$;

-- ---------- row level security ----------
do $$ declare t text; begin
  foreach t in array array['roles','profiles','settings','services','clients','client_notes','indemnities','availability_rules','availability_exceptions','group_bookings',
    'appointments','waitlist','vouchers','package_templates','client_packages','sales','payments','expenses','purchases','cashups','logbook','commission_payments','documents',
    'albums','media','comments','reviews','referrals','messages','qualifications','specials','broadcasts','notifications','device_tokens','backup_log','stock_items','stock_moves','order_items'] loop
    execute format('alter table %I enable row level security', t);
  end loop; end $$;

-- Karin (owner) may do anything in every table – needed for restoring a backup
do $$ declare t text; begin
  foreach t in array array['roles','settings','services','clients','client_notes','indemnities','availability_rules','availability_exceptions','group_bookings',
    'appointments','waitlist','vouchers','package_templates','client_packages','sales','payments','expenses','purchases','cashups','logbook','commission_payments','documents',
    'albums','media','comments','reviews','referrals','messages','qualifications','specials','broadcasts','notifications','backup_log','stock_items','stock_moves','order_items'] loop
    execute format('create policy "owner all" on %I for all using (is_owner()) with check (is_owner())', t);
  end loop; end $$;

-- catalogue (some of it readable before sign-in)
create policy "read settings" on settings for select using (true);
create policy "edit settings" on settings for update using (has_cap('settings') or has_cap('content_edit'));
create policy "read roles" on roles for select using (is_staff());
create policy "edit roles" on roles for all using (has_cap('team')) with check (has_cap('team'));
create policy "read services" on services for select using (perm_ok('prices','public') or auth.uid() is not null);
create policy "edit services" on services for all using (has_cap('content_edit')) with check (has_cap('content_edit'));
create policy "read albums" on albums for select using (true);
create policy "edit albums" on albums for all using (has_cap('gallery_upload')) with check (has_cap('gallery_upload'));
create policy "read quals" on qualifications for select using (perm_ok('qualifications','public'));
create policy "edit quals" on qualifications for all using (has_cap('content_edit') or staff_id = auth.uid()) with check (has_cap('content_edit') or staff_id = auth.uid());
create policy "read specials" on specials for select using ((active and perm_ok('specials','public')) or is_staff());
create policy "edit specials" on specials for all using (has_cap('content_edit')) with check (has_cap('content_edit'));
create policy "read package templates" on package_templates for select using (active or is_staff());
create policy "edit package templates" on package_templates for all using (has_cap('vouchers')) with check (has_cap('vouchers'));

-- people
create policy "read profiles" on profiles for select using (id = auth.uid() or is_staff());
create policy "update profiles" on profiles for update using (id = auth.uid() or has_cap('team'));
create policy "staff read clients" on clients for select using (is_staff());
create policy "edit clients" on clients for all using (has_cap('clients_edit')) with check (has_cap('clients_edit'));
create policy "own client read" on clients for select using (user_id = auth.uid());
create policy "own client update" on clients for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "private notes" on client_notes for all using (has_cap('private_notes')) with check (has_cap('private_notes'));
create policy "staff indemnities" on indemnities for select using (has_cap('private_notes'));
create policy "capture indemnity" on indemnities for insert with check (has_cap('clients_edit') or has_cap('private_notes'));
create policy "own indemnity" on indemnities for select using (client_id = my_client_id());
create policy "accept indemnity" on indemnities for insert with check (client_id = my_client_id());

-- availability & bookings
create policy "read availability" on availability_rules for select using (auth.uid() is not null);
create policy "edit availability" on availability_rules for all using (has_cap('availability_all') or staff_id = auth.uid()) with check (has_cap('availability_all') or staff_id = auth.uid());
create policy "read exceptions" on availability_exceptions for select using (auth.uid() is not null);
create policy "edit exceptions" on availability_exceptions for all using (has_cap('availability_all') or staff_id = auth.uid()) with check (has_cap('availability_all') or staff_id = auth.uid());
create policy "staff read appointments" on appointments for select using (is_staff() and (has_cap('calendar_all') or has_cap('books_view') or staff_id = auth.uid()));
create policy "manage appointments" on appointments for all using (has_cap('bookings_manage')) with check (has_cap('bookings_manage'));
create policy "own work" on appointments for update using (is_staff() and staff_id = auth.uid());
create policy "staff add own bookings" on appointments for insert with check (is_staff() and staff_id = auth.uid());
create policy "client appointments" on appointments for select using (client_id = my_client_id());
create policy "request appointment" on appointments for insert with check (client_id = my_client_id() and status = 'requested'
  and exists (select 1 from indemnities i join settings s on s.id = 'main' where i.client_id = my_client_id() and i.version = s.indemnity_version));
create policy "client leaves review flag" on appointments for update using (false);
create policy "staff groups" on group_bookings for all using (has_cap('waitlist') or has_cap('bookings_manage')) with check (has_cap('waitlist') or has_cap('bookings_manage'));
create policy "own groups" on group_bookings for select using (client_id = my_client_id());
create policy "request group" on group_bookings for insert with check (client_id = my_client_id() and status = 'requested');
create policy "staff waitlist" on waitlist for all using (has_cap('waitlist')) with check (has_cap('waitlist'));
create policy "own waitlist" on waitlist for select using (client_id = my_client_id());
create policy "join waitlist" on waitlist for insert with check (client_id = my_client_id());
create policy "leave waitlist" on waitlist for delete using (client_id = my_client_id());

-- money
create policy "staff vouchers" on vouchers for select using (has_cap('till') or has_cap('vouchers') or has_cap('books_view'));
create policy "sell vouchers" on vouchers for all using (has_cap('vouchers')) with check (has_cap('vouchers'));
create policy "own vouchers" on vouchers for select using (client_id = my_client_id());
create policy "staff packages" on client_packages for select using (has_cap('till') or has_cap('vouchers') or has_cap('books_view'));
create policy "sell packages" on client_packages for all using (has_cap('vouchers')) with check (has_cap('vouchers'));
create policy "own packages" on client_packages for select using (client_id = my_client_id());
create policy "till sales" on sales for all using (has_cap('till') or has_cap('books_view')) with check (has_cap('till'));
create policy "read payments" on payments for select using (has_cap('till') or has_cap('books_view'));
create policy "take payments" on payments for insert with check (has_cap('till') or has_cap('vouchers') or has_cap('books_edit'));
create policy "fix payments" on payments for update using (has_cap('books_edit'));
create policy "delete payments" on payments for delete using (has_cap('books_edit'));
create policy "own payments" on payments for select using (client_id = my_client_id());
create policy "books expenses" on expenses for select using (has_cap('books_view'));
create policy "edit expenses" on expenses for all using (has_cap('books_edit')) with check (has_cap('books_edit'));
create policy "books purchases" on purchases for select using (has_cap('books_view') or has_cap('stock_manage'));
create policy "edit purchases" on purchases for all using (has_cap('books_edit') or has_cap('stock_manage')) with check (has_cap('books_edit') or has_cap('stock_manage'));
create policy "purchase expense" on expenses for insert with check (has_cap('stock_manage') and category = 'Stock purchases');
create policy "books cashups" on cashups for select using (has_cap('books_view') or has_cap('till'));
create policy "do cashup" on cashups for insert with check (has_cap('till') or has_cap('books_edit'));
create policy "books logbook" on logbook for select using (has_cap('books_view') or created_by = auth.uid());
create policy "edit logbook" on logbook for all using (has_cap('books_edit') or created_by = auth.uid()) with check (has_cap('books_edit') or created_by = auth.uid());
create policy "commission" on commission_payments for all using (has_cap('commission_all')) with check (has_cap('commission_all'));
create policy "own commission paid" on commission_payments for select using (staff_id = auth.uid());
create policy "staff documents" on documents for select using (has_cap('till') or has_cap('books_view') or has_cap('vouchers') or has_cap('bookings_manage'));
create policy "make documents" on documents for insert with check (has_cap('till') or has_cap('books_edit') or has_cap('vouchers') or has_cap('bookings_manage'));
create policy "update documents" on documents for update using (has_cap('till') or has_cap('books_edit'));
create policy "own documents" on documents for select using (client_id = my_client_id());

-- gallery, comments, reviews, referrals
create policy "staff media" on media for select using (is_staff());
create policy "upload media" on media for all using (has_cap('gallery_upload')) with check (has_cap('gallery_upload'));
create policy "see media" on media for select using ((visibility = 'public' and perm_ok('gallery','public')) or client_id = my_client_id());
create policy "moderate comments" on comments for all using (has_cap('moderate')) with check (has_cap('moderate'));
create policy "staff read comments" on comments for select using (is_staff());
create policy "see comments" on comments for select using ((status = 'approved' and perm_ok('comments','public')) or user_id = auth.uid());
create policy "add comment" on comments for insert with check (user_id = auth.uid() and status = 'pending');
create policy "delete own comment" on comments for delete using (user_id = auth.uid());
create policy "moderate reviews" on reviews for all using (has_cap('moderate')) with check (has_cap('moderate'));
create policy "staff read reviews" on reviews for select using (is_staff());
create policy "see reviews" on reviews for select using ((status = 'approved' and perm_ok('reviews','public')) or user_id = auth.uid());
create policy "add review" on reviews for insert with check (user_id = auth.uid() and client_id = my_client_id() and status = 'pending');
create policy "staff referrals" on referrals for select using (is_staff());
create policy "own referrals" on referrals for select using (referrer_id = my_client_id());

-- chat & notifications & broadcasts
create policy "staff messages" on messages for all using (has_cap('chat')) with check (has_cap('chat'));
create policy "own messages" on messages for select using (client_id = my_client_id());
create policy "send message" on messages for insert with check (client_id = my_client_id() and sender = 'customer' and sender_id = auth.uid());
create policy "own notifications" on notifications for select using (user_id = auth.uid());
create policy "read notifications" on notifications for update using (user_id = auth.uid());
create policy "staff notify" on notifications for insert with check (is_staff());
create policy "broadcasts" on broadcasts for all using (has_cap('marketing')) with check (has_cap('marketing'));
create policy "own device" on device_tokens for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "staff backup log" on backup_log for all using (is_staff()) with check (is_staff());

-- stock
create policy "read stock" on stock_items for select using (has_cap('stock') or has_cap('stock_manage') or has_cap('till') or has_cap('books_view'));
create policy "use stock" on stock_items for update using (has_cap('stock') or has_cap('till') or has_cap('stock_manage'));
create policy "manage stock" on stock_items for all using (has_cap('stock_manage')) with check (has_cap('stock_manage'));
create policy "stock moves" on stock_moves for all using (has_cap('stock') or has_cap('till') or has_cap('stock_manage') or has_cap('books_view'))
  with check (has_cap('stock') or has_cap('till') or has_cap('stock_manage'));
create policy "orders" on order_items for all using (has_cap('stock') or has_cap('stock_manage')) with check (has_cap('stock') or has_cap('stock_manage'));

-- Public team list: only safe columns (no email, phone or commission)
create or replace view team as
  select id, role, full_name, title, departments, bio, photo_path, color, active from profiles
  where role in ('owner','staff') and (perm_ok('team_public','public') or auth.uid() is not null);
grant select on team to anon, authenticated;

-- ---------- realtime ----------
alter publication supabase_realtime add table messages, appointments, comments, notifications, reviews, group_bookings, waitlist;

-- ---------- file storage (private bucket "media") ----------
insert into storage.buckets (id, name, public) values ('media', 'media', false) on conflict (id) do nothing;

create or replace function can_read_object(obj text) returns boolean language sql stable security definer set search_path = public as $$
  select is_staff()
    or (obj like 'specials/%' and perm_ok('specials','public')) or (obj like 'qualifications/%' and perm_ok('qualifications','public'))
    or (obj like 'team/%' and perm_ok('team_public','public'))
    or exists (select 1 from media m where (m.path = obj or m.thumb_path = obj or m.before_path = obj)
               and ((m.visibility = 'public' and perm_ok('gallery','public')) or m.client_id = my_client_id()))
    or obj like 'refs/' || my_client_id()::text || '/%'
    or obj like 'chat/' || my_client_id()::text || '/%'
    or obj like 'signatures/' || my_client_id()::text || '/%'
$$;
create policy "read files" on storage.objects for select using (bucket_id = 'media' and can_read_object(name));
create policy "staff write files" on storage.objects for insert with check (bucket_id = 'media' and is_staff());
create policy "staff update files" on storage.objects for update using (bucket_id = 'media' and is_staff());
create policy "staff delete files" on storage.objects for delete using (bucket_id = 'media' and is_staff());
create policy "customer uploads" on storage.objects for insert with check (
  bucket_id = 'media' and (name like 'refs/' || my_client_id()::text || '/%' or name like 'chat/' || my_client_id()::text || '/%'
                           or name like 'signatures/' || my_client_id()::text || '/%'));

-- Table access for the app's roles. New Supabase projects no longer grant this automatically.
-- Who sees which rows is still decided by the row-level security policies above.
grant usage on schema public to anon, authenticated;
-- visitors (not signed in): read only, on the public tables
grant select on settings, services, albums, specials, qualifications, media, comments, reviews, team to anon;
-- signed-in users: normal access, still filtered row by row by row-level security
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
grant execute on function busy_slots(timestamptz, timestamptz), perm_ok(text, text), my_role(), is_staff(), is_owner(), has_cap(text), my_client_id(), can_read_object(text) to anon;

-- ===== Hardening (Supabase security advisor) =====
-- Hardening (from Supabase's security advisor). Postgres lets everyone call functions by default.
revoke execute on all functions in schema public from public, anon;
alter default privileges in schema public revoke execute on functions from public;
-- visitors only need the checks that the row-level security rules use
grant execute on function perm_ok(text, text), my_role(), is_staff(), is_owner(), has_cap(text), my_client_id(), can_read_object(text) to anon;
-- trigger functions are never called directly
revoke execute on function handle_new_user(), notify_waitlist(), guard_profile(), guard_appointment() from authenticated;
-- staff notifications only from signed-in people
create or replace function notify_staff(t text, b text, l text) returns void language sql security definer set search_path = public as $$
  insert into notifications (user_id, title, body, link)
  select p.id, t, b, l from profiles p left join roles r on r.key = p.staff_role
  where auth.uid() is not null and (p.role = 'owner' or (p.role = 'staff' and p.active and (r.perms && array['bookings_confirm','chat','moderate'])))
$$;
alter function is_owner() set search_path = public;
alter function is_staff() set search_path = public;
alter function guard_profile() set search_path = public;
alter function guard_appointment() set search_path = public;

-- ===== Main owner account (Karin's business email) =====
-- Karin's business account is always the main owner ("ultimate admin").
-- 1) When it signs up it gets the owner role straight away (no client record).
-- 2) Nobody using the app can demote or deactivate it.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  cid uuid;
  ref uuid;
begin
  if lower(new.email) = 'nelipotnailsandbeauty@gmail.com' then
    insert into profiles (id, email, role, full_name, phone)
    values (new.id, new.email, 'owner', coalesce(new.raw_user_meta_data->>'full_name', 'Karin'), new.raw_user_meta_data->>'phone')
    on conflict (id) do update set role = 'owner', active = true;
    return new;
  end if;

  insert into profiles (id, email, role, full_name, phone)
  values (new.id, new.email, 'customer', coalesce(new.raw_user_meta_data->>'full_name', new.email), new.raw_user_meta_data->>'phone')
  on conflict (id) do nothing;
  select id into ref from clients where referral_code = upper(nullif(new.raw_user_meta_data->>'referral_code', ''));
  select id into cid from clients where lower(email) = lower(new.email) and user_id is null limit 1;
  if cid is not null then
    update clients set user_id = new.id,
      popia_consent = coalesce((new.raw_user_meta_data->>'popia_consent')::boolean, false),
      marketing_opt_in = coalesce((new.raw_user_meta_data->>'marketing_opt_in')::boolean, false)
    where id = cid;
  else
    insert into clients (user_id, full_name, email, phone, birthday, popia_consent, marketing_opt_in, referred_by)
    values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.email), new.email, new.raw_user_meta_data->>'phone',
      nullif(new.raw_user_meta_data->>'birthday','')::date,
      coalesce((new.raw_user_meta_data->>'popia_consent')::boolean, false),
      coalesce((new.raw_user_meta_data->>'marketing_opt_in')::boolean, false), ref)
    returning id into cid;
    if ref is not null and ref <> cid then
      insert into referrals (referrer_id, referred_id) values (ref, cid) on conflict do nothing;
    end if;
  end if;
  return new;
end
$function$;

create or replace function public.guard_profile()
returns trigger
language plpgsql
set search_path to 'public'
as $function$
begin
  if auth.uid() is null then return new; end if;
  if lower(old.email) = 'nelipotnailsandbeauty@gmail.com'
     and (new.role is distinct from 'owner' or new.active is distinct from true or lower(new.email) is distinct from lower(old.email)) then
    raise exception 'The main salon owner account cannot be demoted, deactivated or renamed';
  end if;
  if (new.role is distinct from old.role or new.staff_role is distinct from old.staff_role
      or new.commission_pct is distinct from old.commission_pct
      or new.retail_commission_pct is distinct from old.retail_commission_pct
      or new.active is distinct from old.active) and not has_cap('team') then
    raise exception 'Only the owner or someone allowed to manage the team can change roles';
  end if;
  if new.role = 'owner' and old.role <> 'owner' and not is_owner() then
    raise exception 'Only the owner can make another owner';
  end if;
  return new;
end
$function$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- ===== Outlook-style folders for chats and notifications =====
-- Every signed-in person has their own folder tree (with subfolders).
-- Chats: each staff member keeps their own view of a client's chat (inbox, saved, archived,
-- deleted, or in one of their folders). Notifications: each person files their own.

create table if not exists mail_folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (length(trim(name)) between 1 and 60),
  parent_id uuid references mail_folders on delete cascade,
  sort int default 0,
  created_at timestamptz default now()
);
create index if not exists mail_folders_user on mail_folders (user_id);

create table if not exists thread_states (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  client_id uuid not null references clients on delete cascade,
  status text not null default 'inbox' check (status in ('inbox','archived','deleted','purged')),
  folder_id uuid references mail_folders on delete set null,
  starred boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (user_id, client_id)
);

alter table notifications add column if not exists status text not null default 'inbox';
alter table notifications drop constraint if exists notifications_status_check;
alter table notifications add constraint notifications_status_check check (status in ('inbox','archived','deleted'));
alter table notifications add column if not exists folder_id uuid references mail_folders on delete set null;
alter table notifications add column if not exists starred boolean not null default false;

alter table mail_folders enable row level security;
alter table thread_states enable row level security;

drop policy if exists "own folders" on mail_folders;
create policy "own folders" on mail_folders for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- A subfolder must sit under one of your own folders.
create or replace function public.guard_mail_folder()
returns trigger language plpgsql set search_path to 'public' as $$
begin
  if new.parent_id is not null then
    if new.parent_id = new.id then raise exception 'A folder cannot be inside itself'; end if;
    if not exists (select 1 from mail_folders where id = new.parent_id and user_id = new.user_id) then
      raise exception 'Parent folder not found';
    end if;
    if exists (
      with recursive up as (
        select id, parent_id from mail_folders where id = new.parent_id
        union all select f.id, f.parent_id from mail_folders f join up on f.id = up.parent_id
      ) select 1 from up where id = new.id
    ) then raise exception 'A folder cannot be moved inside its own subfolder'; end if;
  end if;
  return new;
end $$;
drop trigger if exists guard_mail_folder on mail_folders;
create trigger guard_mail_folder before insert or update on mail_folders for each row execute function guard_mail_folder();

-- Chat filing is only for people who may answer chats.
drop policy if exists "own thread states" on thread_states;
create policy "own thread states" on thread_states for all
  using (user_id = auth.uid() and has_cap('chat'))
  with check (user_id = auth.uid() and has_cap('chat')
    and (folder_id is null or exists (select 1 from mail_folders f where f.id = folder_id and f.user_id = auth.uid())));

-- People may delete their own notifications for good.
drop policy if exists "delete own notifications" on notifications;
create policy "delete own notifications" on notifications for delete using (user_id = auth.uid());

-- Filing a notification may only point at your own folder.
create or replace function public.guard_notification_folder()
returns trigger language plpgsql set search_path to 'public' as $$
begin
  if new.folder_id is not null and not exists (select 1 from mail_folders f where f.id = new.folder_id and f.user_id = new.user_id) then
    raise exception 'Folder not found';
  end if;
  return new;
end $$;
drop trigger if exists guard_notification_folder on notifications;
create trigger guard_notification_folder before insert or update of folder_id on notifications for each row execute function guard_notification_folder();

grant select, insert, update, delete on mail_folders, thread_states to authenticated;
revoke execute on function public.guard_mail_folder() from public, anon, authenticated;
revoke execute on function public.guard_notification_folder() from public, anon, authenticated;

-- ===== More service settings Karin controls =====
alter table services add column if not exists description text default '';
alter table services add column if not exists staff_ids uuid[] default '{}';      -- empty = anyone in the department
alter table services add column if not exists cleanup_min int default 0;         -- extra time blocked after the service
alter table services add column if not exists deposit numeric;                    -- deposit needed to secure the booking
alter table services add column if not exists online_booking boolean default true; -- false = "ask Karin to book"
alter table services drop constraint if exists services_cleanup_min_check;
alter table services add constraint services_cleanup_min_check check (cleanup_min between 0 and 240);
alter table services drop constraint if exists services_deposit_check;
alter table services add constraint services_deposit_check check (deposit is null or deposit >= 0);
