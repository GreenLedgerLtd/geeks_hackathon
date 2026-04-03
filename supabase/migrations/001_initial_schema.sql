-- =============================================================================
-- GreenLedger – Initial Schema
-- Migration: 001_initial_schema.sql
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Extensions
-- ---------------------------------------------------------------------------
create extension if not exists "uuid-ossp";


-- ---------------------------------------------------------------------------
-- Custom types
-- ---------------------------------------------------------------------------
create type user_role as enum ('developer', 'investor', 'admin');

create type project_status as enum (
  'draft',
  'submitted',
  'under_review',
  'verified',
  'rejected'
);

create type project_sector as enum (
  'renewable_energy',
  'energy_efficiency',
  'circular_economy',
  'waste_management',
  'water_systems',
  'sustainable_agriculture',
  'climate_tech',
  'carbon_reduction',
  'other'
);

create type funding_structure_type as enum (
  'equity',
  'debt',
  'grant',
  'revenue_sharing',
  'hybrid'
);

create type contact_request_status as enum (
  'pending',
  'accepted',
  'declined'
);


-- ---------------------------------------------------------------------------
-- 1. profiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id                uuid        primary key references auth.users(id) on delete cascade,
  email             text        not null,
  full_name         text,
  role              user_role   not null default 'investor',
  organization      text,
  country           text,
  preferred_locale  text        not null default 'en' check (preferred_locale in ('en', 'fr')),
  avatar_url        text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

-- Auto-update updated_at
create or replace function public.handle_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function public.handle_updated_at();

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, role)
  values (
    new.id,
    new.email,
    coalesce(
      (new.raw_user_meta_data->>'role')::user_role,
      'investor'
    )
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();


-- ---------------------------------------------------------------------------
-- 2. projects
-- ---------------------------------------------------------------------------
create table public.projects (
  id                        uuid              primary key default uuid_generate_v4(),
  developer_id              uuid              not null references public.profiles(id) on delete cascade,

  -- Public basic info
  title                     text              not null,
  summary                   text              not null,
  sector                    project_sector    not null,
  country                   text              not null,
  development_stage         text              not null, -- e.g. 'concept', 'pilot', 'scaling'
  cover_image_url           text,

  -- Gated detailed info (visible to verified investors only)
  description               text,
  technology_used           text,
  operational_model         text,
  scalability_notes         text,

  -- Environmental metrics
  co2_reduction_tons        numeric,
  energy_produced_mwh       numeric,
  energy_saved_mwh          numeric,
  water_saved_m3            numeric,
  waste_reduced_tons        numeric,
  land_restored_hectares    numeric,
  biodiversity_impact       text,
  environmental_objectives  text[],

  -- Financial
  funding_required          numeric,
  funding_currency          text              not null default 'EUR',
  expected_annual_return    numeric,          -- percentage
  funding_structure         funding_structure_type,

  -- Documentation
  feasibility_study_url     text,
  certifications            text[],
  additional_docs_urls      text[],

  -- Green Score (computed by Claude)
  green_score               numeric           check (green_score >= 0 and green_score <= 100),
  green_score_breakdown     jsonb,
  green_score_computed_at   timestamptz,

  -- Status & admin
  status                    project_status    not null default 'draft',
  rejection_reason          text,

  created_at                timestamptz       not null default now(),
  updated_at                timestamptz       not null default now()
);

create trigger projects_updated_at
  before update on public.projects
  for each row execute function public.handle_updated_at();


-- ---------------------------------------------------------------------------
-- 3. investor_bookmarks
-- ---------------------------------------------------------------------------
create table public.investor_bookmarks (
  id            uuid        primary key default uuid_generate_v4(),
  investor_id   uuid        not null references public.profiles(id) on delete cascade,
  project_id    uuid        not null references public.projects(id) on delete cascade,
  created_at    timestamptz not null default now(),

  unique (investor_id, project_id)
);


-- ---------------------------------------------------------------------------
-- 4. contact_requests
-- ---------------------------------------------------------------------------
create table public.contact_requests (
  id            uuid                    primary key default uuid_generate_v4(),
  investor_id   uuid                    not null references public.profiles(id) on delete cascade,
  project_id    uuid                    not null references public.projects(id) on delete cascade,
  message       text                    not null,
  status        contact_request_status  not null default 'pending',
  created_at    timestamptz             not null default now(),
  updated_at    timestamptz             not null default now()
);

create trigger contact_requests_updated_at
  before update on public.contact_requests
  for each row execute function public.handle_updated_at();


-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------
create index idx_projects_developer_id    on public.projects(developer_id);
create index idx_projects_status          on public.projects(status);
create index idx_projects_sector          on public.projects(sector);
create index idx_projects_country         on public.projects(country);
create index idx_projects_green_score     on public.projects(green_score desc);
create index idx_bookmarks_investor_id    on public.investor_bookmarks(investor_id);
create index idx_bookmarks_project_id     on public.investor_bookmarks(project_id);
create index idx_contact_requests_investor on public.contact_requests(investor_id);
create index idx_contact_requests_project  on public.contact_requests(project_id);


-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles          enable row level security;
alter table public.projects          enable row level security;
alter table public.investor_bookmarks enable row level security;
alter table public.contact_requests  enable row level security;


-- profiles
-- Users can read and update their own profile
create policy "profiles: owner read"
  on public.profiles for select
  using (auth.uid() = id);

create policy "profiles: owner update"
  on public.profiles for update
  using (auth.uid() = id);

-- Admins can read all profiles
create policy "profiles: admin read all"
  on public.profiles for select
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );


-- projects: public can view basic fields of verified projects
-- (full column-level gating is enforced in app layer / views)
create policy "projects: public read verified"
  on public.projects for select
  using (status = 'verified');

-- Developers can manage their own projects
create policy "projects: developer insert"
  on public.projects for insert
  with check (
    auth.uid() = developer_id
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'developer'
    )
  );

create policy "projects: developer update own"
  on public.projects for update
  using (
    auth.uid() = developer_id
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'developer'
    )
  );

create policy "projects: developer delete own"
  on public.projects for delete
  using (
    auth.uid() = developer_id
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'developer'
    )
  );

-- Developers can also read their own drafts/non-verified projects
create policy "projects: developer read own"
  on public.projects for select
  using (auth.uid() = developer_id);

-- Admins can do everything on projects
create policy "projects: admin all"
  on public.projects for all
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );


-- investor_bookmarks
create policy "bookmarks: investor manage own"
  on public.investor_bookmarks for all
  using (
    auth.uid() = investor_id
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'investor'
    )
  )
  with check (
    auth.uid() = investor_id
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'investor'
    )
  );


-- contact_requests
-- Investors can create and view their own requests
create policy "contact_requests: investor insert"
  on public.contact_requests for insert
  with check (
    auth.uid() = investor_id
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'investor'
    )
  );

create policy "contact_requests: investor read own"
  on public.contact_requests for select
  using (auth.uid() = investor_id);

-- Developers can view and respond to requests on their projects
create policy "contact_requests: developer read on own projects"
  on public.contact_requests for select
  using (
    exists (
      select 1 from public.projects proj
      where proj.id = project_id and proj.developer_id = auth.uid()
    )
  );

create policy "contact_requests: developer update status"
  on public.contact_requests for update
  using (
    exists (
      select 1 from public.projects proj
      where proj.id = project_id and proj.developer_id = auth.uid()
    )
  );

-- Admins can view all contact requests
create policy "contact_requests: admin all"
  on public.contact_requests for all
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );
