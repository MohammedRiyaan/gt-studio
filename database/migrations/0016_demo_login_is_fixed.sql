-- Many people share the demo login, so its password can be known to everybody. Supabase lets every logged-in person
-- change their own password and email address, also without our website. One visitor could lock out all others.
-- This refuses it for the demo login. To give it another password, delete the login in Supabase and make a new one.
create function private.keep_demo_login() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if exists (select 1 from public.accounts where user_id = old.id and role = 'demo') then
    raise exception 'The demo login cannot be changed.';
  end if;
  return new;
end
$$;
revoke execute on function private.keep_demo_login() from public;

-- Logging in changes other columns of this table, so only these are watched.
create trigger keep_demo_login
  before update on auth.users
  for each row
  when (
    old.encrypted_password is distinct from new.encrypted_password
    or old.email is distinct from new.email
    or old.email_change is distinct from new.email_change
    or old.phone is distinct from new.phone
    or old.phone_change is distinct from new.phone_change
  )
  execute function private.keep_demo_login();
