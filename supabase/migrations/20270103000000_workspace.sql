-- What the workspace screens need: editing projects and plots, and inviting a team.
--
-- Error messages raised with the default code (P0001) are written for people to read, and
-- the app shows them as they are.

-- Owners and admins edit these columns directly. Everything else goes through a function.
-- boundary_verified_by is left out: only we record that a professional confirmed the outlines.
grant update (
  name, location_label, brand_color, logo_url, allowed_origins, boundary_source, boundary_date,
  is_published
) on public.projects to authenticated;
grant update (sales_status, price_kes) on public.parcels to authenticated;
grant delete on public.parcels to authenticated;

create policy "Admins edit projects" on public.projects
  for update to authenticated
  using (organisation_id in (select private.my_organisations('{owner,admin}')))
  with check (organisation_id in (select private.my_organisations('{owner,admin}')));

create policy "Admins edit parcels" on public.parcels
  for update to authenticated
  using (organisation_id in (select private.my_organisations('{owner,admin}')))
  with check (organisation_id in (select private.my_organisations('{owner,admin}')));

create policy "Admins delete parcels" on public.parcels
  for delete to authenticated
  using (organisation_id in (select private.my_organisations('{owner,admin}')));

/** Keeps the "last updated" date that buyers see correct, however the row was changed. */
create function private.touch_parcel()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end
$$;

create trigger touch before update on public.parcels
  for each row
  when (old.sales_status is distinct from new.sales_status
    or old.price_kes is distinct from new.price_kes)
  execute function private.touch_parcel();

create trigger audit_status after update on public.parcels
  for each row
  when (old.sales_status is distinct from new.sales_status
    or old.price_kes is distinct from new.price_kes)
  execute function private.record_audit_event('organisation_id');
create trigger audit_delete after delete on public.parcels
  for each row execute function private.record_audit_event('organisation_id');

/** A confirmation covers one set of outlines, so it ends when a client describes new ones. */
create function private.clear_boundary_verification()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.boundary_verified_by := null;
  return new;
end
$$;

create trigger clear_verification before update on public.projects
  for each row
  when (auth.uid() is not null
    and (old.boundary_source is distinct from new.boundary_source
      or old.boundary_date is distinct from new.boundary_date))
  execute function private.clear_boundary_verification();

/** The public view of a project, whether or not it is published. Callers check access. */
create function private.sales_map(p_project_id uuid)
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
  where p.id = p_project_id;
$$;

revoke execute on function private.sales_map(uuid) from public;

create or replace function public.get_sales_map(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select private.sales_map(id) from public.projects where slug = p_slug and is_published;
$$;

/** The same map for the project's own organisation, before it is published. */
create function public.get_project_map(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select private.sales_map(id) from public.projects
  where slug = p_slug and organisation_id in (select private.my_organisations());
$$;

/** Creates an unpublished project and returns its slug. */
create function public.create_project(
  p_organisation_id uuid,
  p_name text,
  p_location_label text,
  p_boundary_source text,
  p_boundary_date date
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  base_slug text := trim(both '-' from
    left(regexp_replace(lower(trim(p_name)), '[^a-z0-9]+', '-', 'g'), 40));
  new_slug text;
begin
  if p_organisation_id is null
    or p_organisation_id not in (select private.my_organisations('{owner,admin}')) then
    raise exception 'Only owners and admins can create projects';
  end if;
  -- Map addresses are shared by every client, so the random ending avoids clashes.
  insert into public.projects (
    organisation_id, name, slug, location_label, boundary_source, boundary_date
  ) values (
    p_organisation_id,
    trim(p_name),
    coalesce(nullif(base_slug, ''), 'project') || '-' || left(replace(gen_random_uuid()::text, '-', ''), 6),
    nullif(trim(p_location_label), ''),
    trim(p_boundary_source),
    p_boundary_date
  )
  returning slug into new_slug;
  return new_slug;
end
$$;

/**
 * Adds plots from GeoJSON, or updates those with the same code. Never deletes one.
 * All or nothing. Returns how many plots were in the file.
 */
create function public.import_plots(p_project_slug text, p_geojson jsonb)
returns integer
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  project public.projects;
  feature jsonb;
  position integer := 0;
  plot_code text;
  plot_status text;
  plot_price text;
  outline geometry;
  seen text[] := '{}';
begin
  select * into project from public.projects
  where slug = p_project_slug
    and organisation_id in (select private.my_organisations('{owner,admin}'))
  for update;
  if not found then
    raise exception 'Only owners and admins can add plots';
  end if;
  if jsonb_typeof(p_geojson -> 'features') is distinct from 'array'
    or jsonb_array_length(p_geojson -> 'features') = 0 then
    raise exception 'This file has no plots. Export it as a GeoJSON FeatureCollection.';
  end if;
  if jsonb_array_length(p_geojson -> 'features') > 500 then
    raise exception 'A file can hold up to 500 plots. Split it into smaller files.';
  end if;

  for feature in select * from jsonb_array_elements(p_geojson -> 'features') loop
    position := position + 1;
    plot_code := trim(feature -> 'properties' ->> 'code');
    if coalesce(plot_code, '') = '' or char_length(plot_code) > 40 then
      raise exception 'Shape % needs a "code" of up to 40 characters, such as B-12', position;
    end if;
    if plot_code = any (seen) then
      raise exception 'Plot % appears more than once in the file', plot_code;
    end if;
    seen := seen || plot_code;

    plot_status := nullif(lower(trim(feature -> 'properties' ->> 'status')), '');
    if plot_status not in ('available', 'reserved', 'sold') then
      raise exception 'Plot %: status must be available, reserved or sold', plot_code;
    end if;
    plot_price := nullif(replace(trim(feature -> 'properties' ->> 'price_kes'), ',', ''), '');
    if plot_price !~ '^[1-9][0-9]{0,14}$' then
      raise exception 'Plot %: price_kes must be a whole number', plot_code;
    end if;

    if feature -> 'geometry' ->> 'type' is distinct from 'Polygon' then
      raise exception 'Plot % must be a single polygon', plot_code;
    end if;
    begin
      outline := ST_SetSRID(ST_Force2D(ST_GeomFromGeoJSON(feature ->> 'geometry')), 4326);
    exception when others then
      raise exception 'Plot %: the outline could not be read', plot_code;
    end;
    if outline is null or ST_IsEmpty(outline) or not ST_IsValid(outline) then
      raise exception 'Plot %: the outline crosses itself or is incomplete', plot_code;
    end if;
    -- Also catches latitude and longitude the wrong way round, and projected coordinates.
    if not ST_Within(outline, ST_MakeEnvelope(33.5, -5.2, 42.2, 5.6, 4326)) then
      raise exception 'Plot % is outside Kenya. Use longitude, latitude in degrees (WGS 84).', plot_code;
    end if;

    insert into public.parcels (
      organisation_id, project_id, code, sales_status, price_kes, geom
    ) values (
      project.organisation_id, project.id, plot_code, coalesce(plot_status, 'available'),
      plot_price::bigint, outline
    )
    -- A file without a status or price leaves the current one alone.
    on conflict (project_id, code) do update set
      sales_status = coalesce(plot_status, parcels.sales_status),
      price_kes = coalesce(plot_price::bigint, parcels.price_kes),
      geom = excluded.geom;
  end loop;

  update public.projects set boundary_verified_by = null
  where id = project.id and boundary_verified_by is not null;
  return position;
end
$$;

/** Names and roles in an organisation the signed-in person belongs to. */
create function public.get_team(p_organisation_id uuid)
returns table (id uuid, email text, role text, status text, is_you boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, u.email::text, m.role, m.status, m.user_id = (select auth.uid())
  from public.memberships m
  join auth.users u on u.id = m.user_id
  where m.organisation_id = p_organisation_id
    and p_organisation_id in (select private.my_organisations())
  order by m.created_at, m.id;
$$;

/** Changes a colleague's role, or removes them when p_role is null. Owners are protected. */
create function public.change_member(p_membership_id uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  member public.memberships;
begin
  select * into member from public.memberships
  where id = p_membership_id
    and organisation_id in (select private.my_organisations('{owner,admin}'))
  for update;
  if not found then
    raise exception 'Only owners and admins can change the team';
  end if;
  if member.role = 'owner' then
    raise exception 'The owner cannot be changed here';
  end if;
  if p_role is null then
    delete from public.memberships where id = member.id;
  elsif p_role in ('admin', 'analyst', 'viewer') then
    update public.memberships set role = p_role where id = member.id;
  else
    raise exception 'Choose admin, analyst or viewer';
  end if;
end
$$;

/** Stores an invitation. Inviting the same address again replaces its open invitation. */
create function public.create_invitation(
  p_organisation_id uuid,
  p_email text,
  p_role text,
  p_token_hash text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  clean_email text := lower(trim(p_email));
begin
  if p_organisation_id is null
    or p_organisation_id not in (select private.my_organisations('{owner,admin}')) then
    raise exception 'Only owners and admins can invite people';
  end if;
  if exists (
    select from public.memberships m
    join auth.users u on u.id = m.user_id
    where m.organisation_id = p_organisation_id and lower(u.email) = clean_email
  ) then
    raise exception 'That person is already in the team';
  end if;
  delete from public.invitations
  where organisation_id = p_organisation_id and lower(email) = clean_email and accepted_at is null;
  insert into public.invitations (organisation_id, email, role, token_hash)
  values (p_organisation_id, clean_email, p_role, p_token_hash);
end
$$;

create function public.cancel_invitation(p_invitation_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.invitations
  where id = p_invitation_id and accepted_at is null
    and organisation_id in (select private.my_organisations('{owner,admin}'));
  if not found then
    raise exception 'That invitation is no longer open';
  end if;
end
$$;

/** What an invitation link is for. Whoever holds the link may see this, signed in or not. */
create function public.get_invitation(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('organisation', o.name, 'email', i.email, 'role', i.role)
  from public.invitations i
  join public.organisations o on o.id = i.organisation_id
  where i.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
    and i.accepted_at is null and i.expires_at > now();
$$;

/** Joins the signed-in person to the organisation, and returns its id. */
create function public.accept_invitation(p_token text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  invitation public.invitations;
begin
  select * into invitation from public.invitations
  where token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
    and accepted_at is null and expires_at > now()
  for update;
  if not found then
    raise exception 'This invitation has expired or was already used. Ask for a new one.';
  end if;
  -- A forwarded link must not let someone else in.
  if not exists (
    select from auth.users
    where id = auth.uid() and lower(email) = lower(invitation.email)
      and email_confirmed_at is not null
  ) then
    raise exception 'This invitation is for a different email address';
  end if;
  if exists (
    select from public.memberships
    where organisation_id = invitation.organisation_id and user_id = auth.uid()
  ) then
    raise exception 'You are already in this organisation';
  end if;
  insert into public.memberships (organisation_id, user_id, role)
  values (invitation.organisation_id, auth.uid(), invitation.role);
  update public.invitations set accepted_at = now() where id = invitation.id;
  return invitation.organisation_id;
end
$$;

revoke execute on function
  public.get_project_map(text),
  public.create_project(uuid, text, text, text, date),
  public.import_plots(text, jsonb),
  public.get_team(uuid),
  public.change_member(uuid, text),
  public.create_invitation(uuid, text, text, text),
  public.cancel_invitation(uuid),
  public.get_invitation(text),
  public.accept_invitation(text)
from public, anon;
grant execute on function
  public.get_project_map(text),
  public.create_project(uuid, text, text, text, date),
  public.import_plots(text, jsonb),
  public.get_team(uuid),
  public.change_member(uuid, text),
  public.create_invitation(uuid, text, text, text),
  public.cancel_invitation(uuid),
  public.get_invitation(text),
  public.accept_invitation(text)
to authenticated;
grant execute on function public.get_invitation(text) to anon;

notify pgrst, 'reload schema';
