-- Security tests for Nelipot Nails and Beauty. Run after stub.sql, schema.sql, seed.sql, grants.sql.
\set ON_ERROR_STOP 0
\pset footer off
-- people: owner, nail tech, secretary, accountant, two clients (Anika referred by Lerato)
insert into auth.users (id, email, raw_user_meta_data) values
 ('00000000-0000-0000-0000-00000000000a', 'karin@x.co', '{"full_name":"Karin"}'),
 ('00000000-0000-0000-0000-00000000000b', 'thandi@x.co', '{"full_name":"Thandi"}'),
 ('00000000-0000-0000-0000-00000000000e', 'precious@x.co', '{"full_name":"Precious"}'),
 ('00000000-0000-0000-0000-00000000000f', 'sonja@x.co', '{"full_name":"Sonja"}'),
 ('00000000-0000-0000-0000-00000000000c', 'lerato@x.co', '{"full_name":"Lerato","popia_consent":"true"}');
update clients set referral_code = 'LERA7X' where email = 'lerato@x.co';
insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-0000-0000-00000000000d', 'anika@x.co', '{"full_name":"Anika","referral_code":"lera7x"}');
update profiles set role = 'owner' where email = 'karin@x.co';
update profiles set role = 'staff', staff_role = 'nail_tech', departments = '{Nails}', commission_pct = 40 where email = 'thandi@x.co';
update profiles set role = 'staff', staff_role = 'secretary' where email = 'precious@x.co';
update profiles set role = 'staff', staff_role = 'accountant' where email = 'sonja@x.co';
delete from clients where email in ('karin@x.co', 'thandi@x.co', 'precious@x.co', 'sonja@x.co');
insert into media (id, type, path, thumb_path, visibility, client_id) select '10000000-0000-0000-0000-000000000001', 'photo', 'media/pub.jpg', 'thumbs/pub.jpg', 'public', null;
insert into media (id, type, path, visibility, client_id) select '10000000-0000-0000-0000-000000000002', 'photo', 'media/anika.jpg', 'client', id from clients where email = 'anika@x.co';
insert into storage.objects (bucket_id, name) values ('media', 'media/pub.jpg'), ('media', 'media/anika.jpg');
insert into client_notes (id, notes) select id, 'private' from clients where email = 'anika@x.co';
insert into stock_items (name, qty, retail, sell_price) values ('Cuticle oil', 5, true, 120);
insert into messages (client_id, sender, body) select id, 'customer', 'anika msg' from clients where email = 'anika@x.co';
insert into expenses (date, category, amount) values (current_date, 'Rent / home office', 9500);
insert into vouchers (code, value, balance, client_id) select 'GIFTTEST', 300, 300, id from clients where email = 'anika@x.co';
insert into appointments (client_id, staff_id, start_at, end_at, status, price)
  select id, '00000000-0000-0000-0000-00000000000a', current_date + interval '3 day 9 hour', current_date + interval '3 day 10 hour', 'confirmed', 350 from clients where email = 'anika@x.co';
create temp table results (test text, pass boolean);
grant all on results to anon, authenticated;
create or replace function as_user(u text) returns void language plpgsql as $$ begin perform set_config('request.jwt.claim.sub', coalesce(u, ''), false); end $$;
grant execute on function as_user(text) to anon, authenticated;
-- a table the role may not even open counts as "sees nothing"
create or replace function none_visible(tbl text) returns boolean language plpgsql as $$ declare n int; begin execute format('select count(*) from %I', tbl) into n; return n = 0; exception when insufficient_privilege then return true; end $$;
grant execute on function none_visible(text) to anon, authenticated;
insert into results select 'sign-up with referral code links the referral', exists (select 1 from referrals);

-- ===== visitor =====
set role anon; select as_user(null);
insert into results select 'visitor reads price list', (select count(*) from services) > 0;
insert into results select 'visitor sees team names (safe view)', (select count(*) from team) = 4;
insert into results select 'visitor cannot read staff phone/commission', none_visible('profiles');
insert into results select 'visitor sees public photo only', (select count(*) from media) = 1;
insert into results select 'visitor cannot read clients', none_visible('clients');
reset role;
update settings set permissions = '{"prices":"clients","gallery":"clients"}' where id = 'main';
set role anon; select as_user(null);
insert into results select 'visitor blocked from prices when set to Clients', (select count(*) from services) = 0;
insert into results select 'visitor blocked from gallery when set to Clients', (select count(*) from media) = 0;
reset role; update settings set permissions = '{}' where id = 'main';

-- ===== client Lerato =====
set role authenticated; select as_user('00000000-0000-0000-0000-00000000000c');
insert into results select 'client sees only own client card', (select count(*) from clients) = 1;
insert into results select 'client cannot read private notes', (select count(*) from client_notes) = 0;
insert into results select 'client cannot see other client photo', (select count(*) from media) = 1;
insert into results select 'client cannot read expenses', (select count(*) from expenses) = 0;
insert into results select 'client cannot read other vouchers', (select count(*) from vouchers) = 0;
insert into results select 'client cannot read stock', (select count(*) from stock_items) = 0;
do $$ begin
  insert into appointments (client_id, staff_id, start_at, end_at, status) values (my_client_id(), '00000000-0000-0000-0000-00000000000a', now() + interval '2 day', now() + interval '2 day 1 hour', 'requested');
  insert into results values ('client cannot book before signing the indemnity', false);
exception when others then insert into results values ('client cannot book before signing the indemnity', true); end $$;
insert into indemnities (client_id, version, signer_name, answers) values (my_client_id(), 1, 'Lerato', '{}');
do $$ begin
  insert into appointments (client_id, staff_id, start_at, end_at, status) values (my_client_id(), '00000000-0000-0000-0000-00000000000b', now() + interval '2 day', now() + interval '2 day 1 hour', 'requested');
  insert into results values ('client books after signing the indemnity', true);
exception when others then insert into results values ('client books after signing the indemnity', false); end $$;
do $$ begin
  insert into appointments (client_id, start_at, end_at, status) values (my_client_id(), now(), now(), 'confirmed');
  insert into results values ('client cannot self-confirm', false);
exception when others then insert into results values ('client cannot self-confirm', true); end $$;
do $$ begin
  insert into reviews (client_id, user_id, author_name, rating, status) values (my_client_id(), auth.uid(), 'L', 5, 'approved');
  insert into results values ('client cannot post a pre-approved review', false);
exception when others then insert into results values ('client cannot post a pre-approved review', true); end $$;
insert into reviews (client_id, user_id, author_name, rating, body, status) values (my_client_id(), auth.uid(), 'Lerato M.', 5, 'Great', 'pending');
insert into group_bookings (client_id, event_type, event_date, status) values (my_client_id(), 'Wedding', current_date + 40, 'requested');
insert into results select 'client requests a group booking', (select count(*) from group_bookings) = 1;
do $$ begin perform next_doc_number('invoice'); insert into results values ('client cannot number invoices', false);
exception when others then insert into results values ('client cannot number invoices', true); end $$;
do $$ begin perform redeem_voucher('GIFTTEST', 10); insert into results values ('client cannot redeem vouchers', false);
exception when others then insert into results values ('client cannot redeem vouchers', true); end $$;
do $$ begin update profiles set role = 'owner' where id = auth.uid();
  insert into results values ('client cannot make self owner', (select role from profiles where id = auth.uid()) = 'customer');
exception when others then insert into results values ('client cannot make self owner', true); end $$;
reset role;

-- ===== client Anika: waiting list =====
set role authenticated; select as_user('00000000-0000-0000-0000-00000000000d');
insert into waitlist (client_id, date) values (my_client_id(), current_date + 3);
insert into results select 'others cannot see pending review', (select count(*) from reviews) = 0;
insert into results select 'client sees own private photo + public', (select count(*) from media) = 2;
insert into results select 'client sees own voucher', (select count(*) from vouchers) = 1;
reset role;

-- ===== nail tech Thandi =====
set role authenticated; select as_user('00000000-0000-0000-0000-00000000000b');
insert into results select 'nail tech sees only own appointments', (select count(*) from appointments) = 1;
insert into results select 'nail tech cannot read expenses', (select count(*) from expenses) = 0;
insert into results select 'nail tech cannot read private notes', (select count(*) from client_notes) = 0;
insert into results select 'nail tech reads stock', (select count(*) from stock_items) = 1;
do $$ begin update appointments set status = 'confirmed' where status = 'requested';
  insert into results values ('nail tech cannot confirm', false);
exception when others then insert into results values ('nail tech cannot confirm', true); end $$;
do $$ begin update profiles set commission_pct = 90 where id = auth.uid();
  insert into results values ('nail tech cannot raise own commission', (select commission_pct from profiles where id = auth.uid()) = 40);
exception when others then insert into results values ('nail tech cannot raise own commission', true); end $$;
do $$ begin perform redeem_voucher('GIFTTEST', 100); insert into results values ('nail tech redeems voucher at the till', true);
exception when others then insert into results values ('nail tech redeems voucher at the till', false); end $$;
insert into results select 'voucher balance went down', (select balance from vouchers where code = 'GIFTTEST') = 200;
insert into payments (appointment_id, client_id, amount, method, kind) select id, client_id, 360, 'Card', 'payment' from appointments where staff_id = auth.uid() limit 1;
insert into results select 'nail tech sees own commission (40%)', (select commission from my_commission(current_date - 1, current_date + 1)) = 144;
update settings set business_name = 'Hacked' where id = 'main';
insert into results select 'nail tech cannot change settings', (select business_name from settings) <> 'Hacked';
reset role;

-- ===== secretary Precious =====
set role authenticated; select as_user('00000000-0000-0000-0000-00000000000e');
insert into results select 'secretary sees everyone''s calendar', (select count(*) from appointments) = 2;
insert into results select 'secretary cannot read expenses', (select count(*) from expenses) = 0;
update appointments set status = 'confirmed' where status = 'requested';
insert into results select 'secretary can confirm (role permission)', (select count(*) from appointments where status = 'requested') = 0;
reset role;

-- ===== accountant Sonja =====
set role authenticated; select as_user('00000000-0000-0000-0000-00000000000f');
insert into results select 'accountant reads expenses', (select count(*) from expenses) = 1;
insert into results select 'accountant reads payments', (select count(*) from payments) = 1;
insert into results select 'accountant cannot read chats', (select count(*) from messages) = 0;
insert into results select 'accountant cannot read private notes', (select count(*) from client_notes) = 0;
insert into expenses (date, category, amount) values (current_date, 'Bank & card fees', 99);
insert into results select 'accountant captures an expense', (select count(*) from expenses) = 2;
reset role; select as_user(null);
-- role changes take effect; deactivated staff lose access
update roles set perms = array_append(perms, 'books_view') where key = 'nail_tech';
set role authenticated; select as_user('00000000-0000-0000-0000-00000000000b');
insert into results select 'Karin gives nail techs bookkeeping → they see it', (select count(*) from expenses) = 2;
reset role; select as_user(null);
update profiles set active = false where email = 'thandi@x.co';
set role authenticated; select as_user('00000000-0000-0000-0000-00000000000b');
insert into results select 'inactive staff lose their permissions', (select count(*) from expenses) = 0;
reset role;

-- ===== owner Karin =====
set role authenticated; select as_user('00000000-0000-0000-0000-00000000000a');
update appointments set status = 'cancelled' where staff_id = auth.uid();
update reviews set status = 'approved';
insert into results select 'owner approves review', (select count(*) from reviews where status = 'approved') = 1;
insert into results select 'owner numbers documents', next_doc_number('invoice') = 'INV-0001';
select apply_referral_reward((select id from clients where email = 'anika@x.co'));
insert into results select 'referral reward voucher created for the referrer', (select count(*) from vouchers where source = 'referral') = 1;
reset role;
set role authenticated; select as_user('00000000-0000-0000-0000-00000000000d');
insert into results select 'approved review visible to others', (select count(*) from reviews) = 1;
insert into results select 'cancelling notifies the waiting list', (select count(*) from notifications where title like 'A spot opened%') = 1;
reset role;

set role authenticated; select as_user('00000000-0000-0000-0000-00000000000a');
do $$ begin
  insert into settings (id, business_name) values ('main', 'Nelipot Nails and Beauty') on conflict (id) do update set business_name = excluded.business_name;
  insert into indemnities (id, client_id, version, signer_name) select id, client_id, version, signer_name from indemnities on conflict (id) do update set signer_name = excluded.signer_name;
  insert into results values ('owner can restore a backup (insert or update)', true);
exception when others then insert into results values ('owner can restore a backup (insert or update)', false); end $$;
reset role; select as_user(null);
set role authenticated; select as_user('00000000-0000-0000-0000-00000000000e');
do $$ begin
  insert into indemnities (id, client_id, version, signer_name) select id, client_id, version, 'forged' from indemnities on conflict (id) do update set signer_name = excluded.signer_name;
  insert into results values ('secretary cannot overwrite signed indemnities', (select count(*) from indemnities where signer_name = 'forged') = 0);
exception when others then insert into results values ('secretary cannot overwrite signed indemnities', true); end $$;
reset role;

select case when pass then 'PASS' else 'FAIL' end as result, test from results;
select count(*) filter (where pass) as passed, count(*) filter (where not pass or pass is null) as failed from results;
