-- ============================================================================
-- 004: Phone + Password Login Support (No SMS OTP Required)
-- ============================================================================

-- Ensure 1 account per phone number (when phone is provided)
create unique index if not exists idx_profiles_phone_unique
  on public.profiles (regexp_replace(phone, '\D', '', 'g'))
  where phone is not null and trim(phone) <> '';

-- Lookup login email by phone number for Phone + Password sign-in
create or replace function public.get_login_email_by_phone(p_phone text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  clean_digits text;
  found_email text;
begin
  clean_digits := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  if length(clean_digits) > 10 and left(clean_digits, 2) = '91' then
    clean_digits := right(clean_digits, 10);
  end if;

  if clean_digits = '' then
    return null;
  end if;

  select p.email into found_email
  from public.profiles p
  where right(regexp_replace(coalesce(p.phone, ''), '\D', '', 'g'), 10) = right(clean_digits, 10)
  limit 1;

  return found_email;
end;
$$;

grant execute on function public.get_login_email_by_phone(text) to anon, authenticated;
