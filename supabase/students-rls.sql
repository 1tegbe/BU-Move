alter table public.students enable row level security;
alter table public.drivers enable row level security;

do $$
declare
  existing_policy record;
begin
  for existing_policy in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in ('students', 'drivers')
  loop
    execute format(
      'drop policy %I on %I.%I',
      existing_policy.policyname,
      existing_policy.schemaname,
      existing_policy.tablename
    );
  end loop;
end
$$;

revoke all on public.students from public, anon;
grant select, insert, update on public.students to authenticated;
revoke all on public.drivers from public, anon, authenticated;
grant select, insert, update, delete on public.drivers to service_role;

create policy students_select_own on public.students
  for select to authenticated using ((select auth.uid()) = id);
create policy students_insert_own on public.students
  for insert to authenticated with check ((select auth.uid()) = id);
create policy students_update_own on public.students
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);
