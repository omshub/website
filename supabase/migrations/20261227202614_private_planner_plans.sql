create schema if not exists private;

create table public.planner_plans (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (
    char_length(name) between 1 and 80 and name = btrim(name)
    and name !~ '[[:cntrl:]]' and name ~ '[^[:space:]]'
  ),
  plan jsonb not null check (
    octet_length(plan::text) <= 32768
    and jsonb_typeof(plan) = 'object'
    and plan ?& array['program', 'track', 'items']
    and plan - array['program', 'track', 'items', 'shortlist', 'target'] = '{}'::jsonb
    and jsonb_typeof(plan->'program') = 'string'
    and jsonb_typeof(plan->'track') = 'string'
    and jsonb_typeof(plan->'items') = 'array'
    and (not plan ? 'shortlist' or jsonb_typeof(plan->'shortlist') = 'array')
    and (not plan ? 'target' or jsonb_typeof(plan->'target') = 'number')
  ),
  revision integer not null default 1,
  updated_at timestamptz not null default now()
);

create index planner_plans_owner_updated_idx
  on public.planner_plans (owner_id, updated_at desc, id);

alter table public.planner_plans enable row level security;
alter table public.planner_plans force row level security;

revoke all on public.planner_plans from public, anon, authenticated, service_role;
grant select, insert (name, plan), update (name, plan), delete
  on public.planner_plans to authenticated;

-- FOR ALL applies the same predicate to existing and proposed rows.
create policy "Account holders manage their own plans"
  on public.planner_plans for all to authenticated
  using (
    owner_id = (select auth.uid())
    and (select auth.jwt()->'is_anonymous') = 'false'::jsonb
  );

-- Even a direct update through the Data API invalidates stale copies.
create function private.bump_plan_revision()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.revision := old.revision + 1;
  new.updated_at := statement_timestamp();
  return new;
end;
$$;

revoke all on function private.bump_plan_revision() from public, anon, authenticated, service_role;
create trigger bump_plan_revision before update on public.planner_plans
  for each row execute function private.bump_plan_revision();
