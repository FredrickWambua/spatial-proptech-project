-- Adds or updates one client's sales map. Copy this into the Supabase SQL editor,
-- edit the marked values, and run it. It is not a migration.
--
-- Draw or convert the plots to GeoJSON polygons (geojson.io can do both), and give each one:
--   code        such as "B-12"
--   status      available, reserved or sold
--   price_kes   optional whole number
--
-- If the client has registered, set client_slug to the slug of their workspace, shown in the
-- organisations table. Confirm with them that the workspace is theirs: its members see the leads.
--
-- Running it again updates plots with the same code. It never deletes a plot.
-- Use only outlines the client has permission to publish.

do $$
declare
  -- EDIT THESE ----------------------------------------------------------------
  client_name text := 'Client Developer Ltd';
  client_slug text := 'client-developer';
  project_name text := 'Project Name';
  project_slug text := 'project-name';
  place text := 'Tigoni, Kiambu County';
  colour text := '#14532d';
  logo text := null; -- 'https://www.example.co.ke/logo.png'
  websites text[] := array['https://www.example.co.ke'];
  outline_source text := 'Masterplan supplied by Client Developer Ltd';
  outline_date date := '2027-01-01';
  verified_by text := null; -- the licensed surveyor, only if they confirmed the outlines
  publish boolean := false; -- true makes the map public
  plots jsonb := $json$
  {
    "type": "FeatureCollection",
    "features": [
      {
        "type": "Feature",
        "properties": { "code": "A-1", "status": "available", "price_kes": 8500000 },
        "geometry": {
          "type": "Polygon",
          "coordinates": [[[36.6822, -1.1326], [36.6824, -1.1325], [36.6823, -1.1323], [36.6821, -1.1324], [36.6822, -1.1326]]]
        }
      }
    ]
  }
  $json$;
  -----------------------------------------------------------------------------
  org uuid;
  project uuid;
begin
  -- Running this is our approval of the client, so their published maps are public.
  insert into public.organisations (name, slug, is_approved)
  values (client_name, client_slug, true)
  on conflict (slug) do update set name = excluded.name, is_approved = true
  returning id into org;

  if exists (
    select from public.projects p where p.slug = project_slug and p.organisation_id <> org
  ) then
    raise exception 'The project slug "%" belongs to another organisation', project_slug;
  end if;

  insert into public.projects (
    organisation_id, name, slug, location_label, brand_color, logo_url, allowed_origins,
    boundary_source, boundary_date, boundary_verified_by, is_published
  ) values (
    org, project_name, project_slug, place, colour, logo, websites,
    outline_source, outline_date, verified_by, publish
  )
  on conflict (slug) do update set
    name = excluded.name,
    location_label = excluded.location_label,
    brand_color = excluded.brand_color,
    logo_url = excluded.logo_url,
    allowed_origins = excluded.allowed_origins,
    boundary_source = excluded.boundary_source,
    boundary_date = excluded.boundary_date,
    boundary_verified_by = excluded.boundary_verified_by,
    is_published = excluded.is_published
  returning id into project;

  insert into public.parcels (organisation_id, project_id, code, sales_status, price_kes, geom)
  select
    org,
    project,
    f -> 'properties' ->> 'code',
    coalesce(f -> 'properties' ->> 'status', 'available'),
    (f -> 'properties' ->> 'price_kes')::bigint,
    ST_SetSRID(ST_GeomFromGeoJSON(f ->> 'geometry'), 4326)
  from jsonb_array_elements(plots -> 'features') as f
  on conflict (project_id, code) do update set
    sales_status = excluded.sales_status,
    price_kes = excluded.price_kes,
    geom = excluded.geom,
    updated_at = now();
end
$$;
