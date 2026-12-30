-- Lets a lead refer to a clicked map location instead of a listed parcel.
-- Safe to run more than once, and on a table that already has some of these columns.
alter table public.site_pack_requests
  alter column parcel_id drop not null,
  add column if not exists custom_lat double precision,
  add column if not exists custom_lng double precision,
  add column if not exists location_label text;

alter table public.site_pack_requests
  drop constraint if exists site_pack_requests_custom_site_valid,
  drop constraint if exists site_pack_requests_has_target,
  add constraint site_pack_requests_custom_site_valid check (
    custom_lat between -90 and 90
    and custom_lng between -180 and 180
    and char_length(location_label) <= 300
  ),
  add constraint site_pack_requests_has_target check (
    parcel_id is not null or (custom_lat is not null and custom_lng is not null)
  );

-- Visitors may only write the columns listed here and in the first migration.
grant insert (custom_lat, custom_lng, location_label)
  on public.site_pack_requests to anon, authenticated;

-- Makes the API pick up the new columns straight away.
notify pgrst, 'reload schema';
