grant all on all tables in schema public to anon, authenticated;
grant all on storage.objects to anon, authenticated;
grant execute on all functions in schema public to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
