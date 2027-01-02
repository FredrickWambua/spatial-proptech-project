-- We approve an organisation before any of its maps can be public.
--
-- To approve one: Table Editor > organisations > set is_approved to true. Setting it back to
-- false hides all its maps at once. Every organisation starts unapproved, including those that
-- already exist.

alter table public.organisations
  add column is_approved boolean not null default false,
  add column approval_requested_at timestamptz;

/** Refuses publishing early, with a message. The public functions below are the real gate. */
create function private.require_approval()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select from public.organisations where id = new.organisation_id and is_approved
  ) then
    raise exception 'We need to approve your organisation before its maps can be public';
  end if;
  return new;
end
$$;

revoke execute on function private.require_approval() from public;

create trigger require_approval before update on public.projects
  for each row
  when (auth.uid() is not null and new.is_published and not old.is_published)
  execute function private.require_approval();

create or replace function public.get_sales_map(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select private.sales_map(p.id)
  from public.projects p
  join public.organisations o on o.id = p.organisation_id
  where p.slug = p_slug and p.is_published and o.is_approved;
$$;

create or replace function public.get_sales_map_origins(p_slug text)
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select p.allowed_origins
  from public.projects p
  join public.organisations o on o.id = p.organisation_id
  where p.slug = p_slug and p.is_published and o.is_approved;
$$;

create or replace function public.submit_sales_lead(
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
set search_path = ''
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
  join public.organisations o on o.id = p.organisation_id
  where p.slug = p_slug and p.is_published and o.is_approved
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

/** Records that an organisation wants approval. True only the first time. */
create function public.request_approval(p_organisation_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_organisation_id is null
    or p_organisation_id not in (select private.my_organisations('{owner,admin}')) then
    raise exception 'Only owners and admins can ask for approval';
  end if;
  update public.organisations set approval_requested_at = now()
  where id = p_organisation_id and approval_requested_at is null and not is_approved;
  return found;
end
$$;

/**
 * Who to tell about a new enquiry, for our server only. Null once a project has had more than
 * 20 enquiries in an hour: they are still stored, but a spammer cannot flood people's inboxes.
 */
create function public.get_lead_alert(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'project', p.name,
    'emails', (
      select coalesce(jsonb_agg(u.email), '[]'::jsonb)
      from public.memberships m
      join auth.users u on u.id = m.user_id
      where m.organisation_id = p.organisation_id
        and m.status = 'active' and m.role in ('owner', 'admin')
    )
  )
  from public.projects p
  where p.slug = p_slug
    and (
      select count(*) from public.site_pack_requests r
      where r.project_id = p.id and r.created_at > now() - interval '1 hour'
    ) <= 20;
$$;

revoke execute on function public.request_approval(uuid), public.get_lead_alert(text)
  from public, anon, authenticated;
grant execute on function public.request_approval(uuid) to authenticated;
grant execute on function public.get_lead_alert(text) to service_role;

notify pgrst, 'reload schema';
