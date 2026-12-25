-- With the setting "Automatic RLS", Supabase adds a function that switches on Row Level Security for new tables.
-- It is only meant for the database itself, but everybody may call it. This closes it; the setting keeps working.
-- A project without that setting doesn't have the function, so we look first.
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated, service_role;
  end if;
end $$;
