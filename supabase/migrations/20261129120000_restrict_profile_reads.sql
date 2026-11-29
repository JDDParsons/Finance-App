-- Profiles hold names, email addresses and household ids. The original policy let
-- anyone read all of them, including signed-out callers using the public anon key.
-- Signed-in users may now read their own profile and those of their household.
drop policy if exists "Enable read access for all users" on public."Profile";

create policy "Enable select for own profile and household" on public."Profile"
  for select
  to authenticated
  using (
    user_id = (select auth.uid())
    -- security definer, so it reads Household_Member without depending on its policies
    or household_id = (select public.get_user_household_id())
  );

-- Nothing signed out reads this table, so it needs no access at all.
revoke all on table public."Profile" from anon;
