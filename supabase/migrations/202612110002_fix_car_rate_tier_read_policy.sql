-- Public vehicle pages read tier rows anonymously. Avoid calling the
-- administrator-only is_admin() function from this public SELECT policy.
drop policy if exists "Anyone can read tiers for active cars" on public.car_rate_tiers;

create policy "Anyone can read tiers for active cars" on public.car_rate_tiers
  for select to anon, authenticated using (
    exists (select 1 from public.cars c where c.id = car_id and c.is_active)
    or exists (
      select 1 from public.cars c
      join public.owners o on o.id = c.owner_id
      where c.id = car_id and o.profile_id = (select auth.uid())
    )
  );
