-- Folder tests. Run in the same session right after rls_test.sql (uses its people and helpers).
\set ON_ERROR_STOP 0
reset role; select as_user(null);
create temp table fres (test text, pass boolean);
grant all on fres to anon, authenticated;
insert into notifications (user_id, title, body) values
 ('00000000-0000-0000-0000-00000000000a', 'for karin', 'x'),
 ('00000000-0000-0000-0000-00000000000d', 'for anika', 'x');

-- Karin: folders, subfolders, filing chats and notifications
set role authenticated; select as_user('00000000-0000-0000-0000-00000000000a');
insert into mail_folders (id, name) values ('20000000-0000-0000-0000-000000000001', 'Clients');
insert into mail_folders (id, name, parent_id) values ('20000000-0000-0000-0000-000000000002', 'Bridal', '20000000-0000-0000-0000-000000000001');
insert into fres select 'owner creates folder and subfolder', (select count(*) from mail_folders) = 2;
do $$ begin
  update mail_folders set parent_id = '20000000-0000-0000-0000-000000000002' where id = '20000000-0000-0000-0000-000000000001';
  insert into fres values ('folder cannot go inside its own subfolder', false);
exception when others then insert into fres values ('folder cannot go inside its own subfolder', true); end $$;
insert into thread_states (client_id, status, folder_id, starred)
  select id, 'inbox', '20000000-0000-0000-0000-000000000002', true from clients where email = 'anika@x.co';
insert into fres select 'owner files a chat in a subfolder', (select count(*) from thread_states where folder_id is not null and starred) = 1;
update notifications set folder_id = '20000000-0000-0000-0000-000000000001', status = 'archived' where title = 'for karin';
insert into fres select 'owner files own notification', (select count(*) from notifications where title = 'for karin' and status = 'archived') = 1;
delete from notifications where title = 'for karin';
insert into fres select 'owner deletes own notification for good', (select count(*) from notifications where title = 'for karin') = 0;
reset role; select as_user(null);

-- Thandi (nail tech): cannot see or use Karin's folders
set role authenticated; select as_user('00000000-0000-0000-0000-00000000000b');
insert into fres select 'others cannot see owner''s folders', (select count(*) from mail_folders) = 0;
insert into fres select 'others cannot see owner''s chat filing', (select count(*) from thread_states) = 0;
delete from notifications where title = 'for anika';
reset role; select as_user(null);
insert into fres select 'staff cannot delete someone else''s notification', (select count(*) from notifications where title = 'for anika') = 1;
set role authenticated; select as_user('00000000-0000-0000-0000-00000000000b');
do $$ begin
  insert into mail_folders (name, parent_id) values ('sneaky', '20000000-0000-0000-0000-000000000001');
  insert into fres values ('cannot make a subfolder in someone else''s folder', false);
exception when others then insert into fres values ('cannot make a subfolder in someone else''s folder', true); end $$;
do $$ begin
  insert into mail_folders (user_id, name) values ('00000000-0000-0000-0000-00000000000a', 'planted');
  insert into fres values ('cannot create a folder for someone else', false);
exception when others then insert into fres values ('cannot create a folder for someone else', true); end $$;
reset role; select as_user(null);

-- Anika (client): no chat filing, cannot file into someone else's folder
set role authenticated; select as_user('00000000-0000-0000-0000-00000000000d');
do $$ begin
  insert into thread_states (client_id) select id from clients where email = 'anika@x.co';
  insert into fres values ('clients cannot file chats', (select count(*) from thread_states) = 0);
exception when others then insert into fres values ('clients cannot file chats', true); end $$;
do $$ begin
  update notifications set folder_id = '20000000-0000-0000-0000-000000000001' where title = 'for anika';
  insert into fres values ('cannot file into someone else''s folder', (select count(*) from notifications where folder_id is not null) = 0);
exception when others then insert into fres values ('cannot file into someone else''s folder', true); end $$;
insert into mail_folders (name) values ('My stuff');
insert into fres select 'client can make own folder for notifications', (select count(*) from mail_folders) = 1;
reset role; select as_user(null);

-- Visitor
set role anon;
insert into fres select 'visitor sees no folders', none_visible('mail_folders') and none_visible('thread_states');
reset role;

select case when pass then 'PASS' else 'FAIL' end as result, test from fres;
select count(*) filter (where pass) as passed, count(*) filter (where not pass or pass is null) as failed from fres;
