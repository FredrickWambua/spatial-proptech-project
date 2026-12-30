-- Leads from the "Request Site Pack" form.
create table public.site_pack_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  parcel_id text not null check (char_length(parcel_id) between 1 and 40),
  full_name text not null check (char_length(full_name) between 2 and 120),
  email text not null check (char_length(email) <= 254 and email like '%_@_%'),
  phone text check (char_length(phone) <= 32),
  message text check (char_length(message) <= 1000)
);

alter table public.site_pack_requests enable row level security;

-- Visitors can submit a lead; nobody can read leads with the public key.
revoke all on public.site_pack_requests from anon, authenticated;
grant insert (parcel_id, full_name, email, phone, message)
  on public.site_pack_requests to anon, authenticated;

create policy "Anyone can submit a site pack request"
  on public.site_pack_requests for insert
  to anon, authenticated
  with check (true);
