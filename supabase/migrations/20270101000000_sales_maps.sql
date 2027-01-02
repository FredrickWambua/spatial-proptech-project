-- Organisations, their sales-map projects, and the plots in them.
-- Visitors have no access to these tables. They see published plots, and send
-- enquiries, only through the three functions at the end.

create extension if not exists postgis with schema extensions;

-- A parcels table created outside these migrations is kept, with its rows, under
-- another name. Nothing in this project uses it.
do $$
declare
  index_name text;
begin
  if to_regclass('public.parcels') is not null and not exists (
    select from information_schema.columns
    where table_schema = 'public' and table_name = 'parcels' and column_name = 'organisation_id'
  ) then
    alter table public.parcels rename to parcels_legacy;
    -- Indexes keep their old names, which the new table needs.
    for index_name in
      select indexname from pg_indexes
      where schemaname = 'public' and tablename = 'parcels_legacy'
    loop
      execute format('alter index public.%I rename to %I', index_name, left('legacy_' || index_name, 63));
    end loop;
    alter table public.parcels_legacy enable row level security;
    revoke all on public.parcels_legacy from anon, authenticated;
  end if;
end
$$;

create table public.organisations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  created_at timestamptz not null default now()
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations (id),
  name text not null check (char_length(name) between 2 and 120),
  -- Used in the map address: /embed/<slug>. The app reserves "demo".
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and slug <> 'demo'),
  location_label text check (char_length(location_label) <= 200),
  brand_color text not null default '#171717' check (brand_color ~ '^#[0-9a-fA-F]{6}$'),
  logo_url text check (logo_url ~ '^https://[^\s]+$'),
  -- Websites allowed to embed the map, such as https://www.example.co.ke
  allowed_origins text[] not null default '{}' check (
    array_to_string(allowed_origins, ' ', '?')
      ~ '^(https://[a-z0-9]([a-z0-9.-]*[a-z0-9])?(:[0-9]{1,5})?( |$))*$'
  ),
  -- Provenance of the plot outlines, shown to visitors.
  boundary_source text not null check (char_length(boundary_source) between 2 and 300),
  boundary_date date not null,
  -- Name the licensed professional only when they have confirmed the outlines.
  boundary_verified_by text check (char_length(boundary_verified_by) between 2 and 200),
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  unique (id, organisation_id)
);

create table public.parcels (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null,
  project_id uuid not null,
  code text not null check (char_length(code) between 1 and 40),
  sales_status text not null default 'available'
    check (sales_status in ('available', 'reserved', 'sold')),
  price_kes bigint check (price_kes > 0),
  is_published boolean not null default true,
  geom geometry(Polygon, 4326) not null check (ST_IsValid(geom)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, code),
  -- A plot always belongs to the same organisation as its project.
  foreign key (project_id, organisation_id) references public.projects (id, organisation_id)
);

create index parcels_geom_idx on public.parcels using gist (geom);
create index parcels_organisation_idx on public.parcels (organisation_id);
create index projects_organisation_idx on public.projects (organisation_id);

-- No policies: until staff accounts exist, only the dashboard can read or change these.
alter table public.organisations enable row level security;
alter table public.projects enable row level security;
alter table public.parcels enable row level security;
revoke all on public.organisations, public.projects, public.parcels from anon, authenticated;

-- Visitors have no grant on these columns, so only submit_sales_lead can fill them.
alter table public.site_pack_requests
  add column organisation_id uuid,
  add column project_id uuid,
  add column consented_at timestamptz,
  add column consent_text text check (char_length(consent_text) <= 500),
  add foreign key (project_id, organisation_id) references public.projects (id, organisation_id);

create index site_pack_requests_organisation_idx
  on public.site_pack_requests (organisation_id, created_at desc);

/** Everything a visitor may see of a published map, or null. */
create function public.get_sales_map(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = public, extensions, pg_temp
as $$
  select jsonb_build_object(
    'slug', p.slug,
    'organisation', o.name,
    'name', p.name,
    'locationLabel', p.location_label,
    'brandColor', p.brand_color,
    'logoUrl', p.logo_url,
    'boundarySource', p.boundary_source,
    'boundaryDate', p.boundary_date,
    'boundaryVerifiedBy', p.boundary_verified_by,
    'plots', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'code', c.code,
            'status', c.sales_status,
            'priceKes', c.price_kes,
            'statusDate', c.updated_at::date,
            'areaSqm', round(ST_Area(ST_Transform(c.geom, 32737))::numeric, 1),
            'geometry', ST_AsGeoJSON(c.geom, 7)::jsonb
          )
          order by c.code
        )
        from public.parcels c
        where c.project_id = p.id and c.is_published
      ),
      '[]'::jsonb
    )
  )
  from public.projects p
  join public.organisations o on o.id = p.organisation_id
  where p.slug = p_slug and p.is_published;
$$;

/** Websites allowed to embed a published map. */
create function public.get_sales_map_origins(p_slug text)
returns text[]
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select allowed_origins from public.projects where slug = p_slug and is_published;
$$;

/** Stores an enquiry. The organisation comes from the map, never from the visitor. */
create function public.submit_sales_lead(
  p_slug text,
  p_plot_code text,
  p_full_name text,
  p_email text,
  p_phone text,
  p_message text,
  p_consent_text text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  plot public.parcels;
begin
  if coalesce(trim(p_consent_text), '') = '' then
    raise exception 'Consent is required';
  end if;

  select c.* into plot
  from public.parcels c
  join public.projects p on p.id = c.project_id
  where p.slug = p_slug and p.is_published
    and c.code = p_plot_code and c.is_published and c.sales_status <> 'sold';
  if not found then
    raise exception 'This plot is not open for enquiries';
  end if;

  insert into public.site_pack_requests (
    parcel_id, organisation_id, project_id, full_name, email, phone, message,
    consented_at, consent_text
  ) values (
    plot.code, plot.organisation_id, plot.project_id, p_full_name, p_email, p_phone, p_message,
    now(), p_consent_text
  );
end
$$;

revoke execute on function
  public.get_sales_map(text),
  public.get_sales_map_origins(text),
  public.submit_sales_lead(text, text, text, text, text, text, text)
from public;
grant execute on function
  public.get_sales_map(text),
  public.get_sales_map_origins(text),
  public.submit_sales_lead(text, text, text, text, text, text, text)
to anon, authenticated;

notify pgrst, 'reload schema';
