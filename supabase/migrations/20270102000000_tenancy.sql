-- Members, roles, invitations, plans, subscriptions and the audit log.
-- Signed-in people can read their own organisation's rows. They cannot write to any
-- table directly: create_organisation is the only way in from the browser for now.

create schema if not exists private;

create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'analyst', 'viewer')),
  status text not null default 'active' check (status in ('active', 'suspended')),
  created_at timestamptz not null default now(),
  unique (organisation_id, user_id)
);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations (id) on delete cascade,
  email text not null check (char_length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  -- Ownership is transferred, not handed out by email.
  role text not null check (role in ('admin', 'analyst', 'viewer')),
  -- SHA-256 of the token in the link, so a database leak does not leak usable links.
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.plans (
  id text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null,
  limits jsonb not null default '{}' check (jsonb_typeof(limits) = 'object'),
  entitlements jsonb not null default '[]' check (jsonb_typeof(entitlements) = 'array'),
  -- Unpublished plans are visible only to organisations subscribed to them.
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null unique references public.organisations (id) on delete cascade,
  plan_id text not null references public.plans (id),
  status text not null check (status in ('trialing', 'active', 'past_due', 'cancelled')),
  provider_reference text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- An organisation with audit history cannot be deleted. That is deliberate.
create table public.audit_events (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations (id),
  -- Null for changes made in the dashboard. Not a foreign key, so it outlives the account.
  actor_id uuid,
  action text not null,
  target_id uuid not null,
  occurred_at timestamptz not null default now()
);

create index memberships_user_idx on public.memberships (user_id);
create unique index invitations_open_idx
  on public.invitations (organisation_id, lower(email)) where accepted_at is null;
create index audit_events_organisation_idx
  on public.audit_events (organisation_id, occurred_at desc);

-- Proposed tiers from the product blueprint, unpublished until they are agreed.
insert into public.plans (id, name, limits, entitlements) values
  ('professional', 'Professional', '{"assessments_per_month": 5, "members": 1}',
    '["basic_reports", "saved_sites", "basic_comparison"]'),
  ('business', 'Business', '{"assessments_per_month": 20}',
    '["basic_reports", "saved_sites", "advanced_comparison", "pdf_exports", "team", "lead_analytics"]'),
  ('enterprise', 'Enterprise', '{}', '[]');

/**
 * Organisations the signed-in person is an active member of, optionally in given roles.
 * Security definer: a policy on memberships that read memberships itself would recurse.
 */
create function private.my_organisations(allowed_roles text[] default null)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select organisation_id
  from public.memberships
  where user_id = (select auth.uid())
    and status = 'active'
    and (allowed_roles is null or role = any (allowed_roles));
$$;

revoke execute on function private.my_organisations(text[]) from public;
grant usage on schema private to authenticated;
grant execute on function private.my_organisations(text[]) to authenticated;

alter table public.memberships enable row level security;
alter table public.invitations enable row level security;
alter table public.plans enable row level security;
alter table public.subscriptions enable row level security;
alter table public.audit_events enable row level security;

revoke all on
  public.memberships, public.invitations, public.plans, public.subscriptions, public.audit_events
from anon, authenticated;

grant select on
  public.organisations, public.projects, public.parcels, public.site_pack_requests,
  public.memberships, public.plans, public.subscriptions, public.audit_events
to authenticated;
-- Everything except token_hash.
grant select (id, organisation_id, email, role, expires_at, accepted_at, created_at)
  on public.invitations to authenticated;

create policy "Members read their organisation" on public.organisations
  for select to authenticated
  using (id in (select private.my_organisations()));

create policy "Members read projects" on public.projects
  for select to authenticated
  using (organisation_id in (select private.my_organisations()));

create policy "Members read parcels" on public.parcels
  for select to authenticated
  using (organisation_id in (select private.my_organisations()));

-- Leads hold personal data, so viewers do not see them. Explorer leads have no
-- organisation and stay visible only in the dashboard.
create policy "Staff read their organisation's leads" on public.site_pack_requests
  for select to authenticated
  using (organisation_id in (select private.my_organisations('{owner,admin,analyst}')));

create policy "Members read the team" on public.memberships
  for select to authenticated
  using (organisation_id in (select private.my_organisations()));

create policy "Admins read invitations" on public.invitations
  for select to authenticated
  using (organisation_id in (select private.my_organisations('{owner,admin}')));

create policy "Owners read the subscription" on public.subscriptions
  for select to authenticated
  using (organisation_id in (select private.my_organisations('{owner}')));

create policy "Published or subscribed plans" on public.plans
  for select to authenticated
  using (is_published or id in (select plan_id from public.subscriptions));

create policy "Admins read the audit log" on public.audit_events
  for select to authenticated
  using (organisation_id in (select private.my_organisations('{owner,admin}')));

/** Records every change, including those made in the dashboard. */
create function private.record_audit_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  changed jsonb := to_jsonb(case when tg_op = 'DELETE' then old else new end);
begin
  insert into public.audit_events (organisation_id, actor_id, action, target_id)
  values (
    (changed ->> tg_argv[0])::uuid,
    auth.uid(),
    tg_table_name || '.' || lower(tg_op),
    (changed ->> 'id')::uuid
  );
  return null;
end
$$;

revoke execute on function private.record_audit_event() from public;

create trigger audit after insert or update on public.organisations
  for each row execute function private.record_audit_event('id');
create trigger audit after insert or update or delete on public.memberships
  for each row execute function private.record_audit_event('organisation_id');
create trigger audit after insert or update or delete on public.invitations
  for each row execute function private.record_audit_event('organisation_id');
create trigger audit after insert or update or delete on public.subscriptions
  for each row execute function private.record_audit_event('organisation_id');
create trigger audit after insert or update or delete on public.projects
  for each row execute function private.record_audit_event('organisation_id');

/** Creates an organisation owned by the signed-in person, and returns its id. */
create function public.create_organisation(p_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  clean_name text := trim(p_name);
  base_slug text;
  new_id uuid;
begin
  if owner_id is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  -- One request at a time per person, so a double click cannot create two.
  perform pg_advisory_xact_lock(hashtextextended(owner_id::text, 0));
  if exists (
    select from public.memberships where user_id = owner_id and role = 'owner'
  ) then
    raise exception 'You already own an organisation';
  end if;

  -- The random ending stops anyone claiming the slug we would give a client, and with it
  -- the plots and leads loaded under that slug.
  base_slug := trim(both '-' from left(regexp_replace(lower(clean_name), '[^a-z0-9]+', '-', 'g'), 40));
  insert into public.organisations (name, slug)
  values (
    clean_name,
    coalesce(nullif(base_slug, ''), 'org') || '-' || left(replace(gen_random_uuid()::text, '-', ''), 8)
  )
  returning id into new_id;
  insert into public.memberships (organisation_id, user_id, role) values (new_id, owner_id, 'owner');
  return new_id;
end
$$;

revoke execute on function public.create_organisation(text) from public, anon;
grant execute on function public.create_organisation(text) to authenticated;

notify pgrst, 'reload schema';
