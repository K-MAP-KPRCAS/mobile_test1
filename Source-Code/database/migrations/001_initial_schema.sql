-- TransitPulse Initial Schema (Supabase PostgreSQL)
-- Run in Supabase SQL Editor or via Supabase CLI migrations.

create extension if not exists "pgcrypto";

-- ============================================================================
-- ENUMS
-- ============================================================================
create type user_role as enum ('admin', 'technician', 'staff');

create type machine_status as enum (
  'operational',
  'maintenance_due',
  'under_maintenance',
  'out_of_service',
  'retired'
);

create type breakdown_severity as enum ('low', 'medium', 'high', 'critical');

create type breakdown_status as enum ('open', 'in_progress', 'resolved', 'closed');

-- ============================================================================
-- TABLES
-- ============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null default '',
  role user_role not null default 'staff',
  phone text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.machines (
  id uuid primary key default gen_random_uuid(),
  asset_code text not null unique,
  name text not null,
  category text not null default 'General',
  location text not null default '',
  manufacturer text,
  model_number text,
  status machine_status not null default 'operational',
  install_date date,
  operating_hours numeric(12, 2) not null default 0,
  photo_url text,
  notes text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.maintenance_schedules (
  id uuid primary key default gen_random_uuid(),
  machine_id uuid not null references public.machines(id) on delete cascade,
  title text not null,
  description text,
  interval_days integer not null check (interval_days > 0),
  last_serviced_date date,
  next_due_date date not null,
  reminder_days_before integer not null default 3 check (reminder_days_before >= 0),
  is_active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.service_records (
  id uuid primary key default gen_random_uuid(),
  client_id uuid unique default gen_random_uuid(),
  machine_id uuid not null references public.machines(id) on delete cascade,
  schedule_id uuid references public.maintenance_schedules(id) on delete set null,
  technician_id uuid references public.profiles(id) on delete set null,
  service_date date not null default current_date,
  summary text not null,
  parts_replaced text,
  cost numeric(12, 2) not null default 0 check (cost >= 0),
  duration_minutes integer not null default 0 check (duration_minutes >= 0),
  status_after machine_status not null default 'operational',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.breakdowns (
  id uuid primary key default gen_random_uuid(),
  client_id uuid unique default gen_random_uuid(),
  machine_id uuid not null references public.machines(id) on delete cascade,
  reported_by uuid references public.profiles(id) on delete set null,
  assigned_to uuid references public.profiles(id) on delete set null,
  title text not null,
  description text not null,
  severity breakdown_severity not null default 'medium',
  status breakdown_status not null default 'open',
  photo_url text,
  resolution_notes text,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.device_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  expo_push_token text not null unique,
  platform text not null default 'android',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- INDEXES
-- ============================================================================
create index if not exists idx_machines_status on public.machines(status);
create index if not exists idx_machines_updated_at on public.machines(updated_at);
create index if not exists idx_schedules_due on public.maintenance_schedules(next_due_date, is_active);
create index if not exists idx_schedules_machine on public.maintenance_schedules(machine_id);
create index if not exists idx_services_machine_date on public.service_records(machine_id, service_date desc);
create index if not exists idx_breakdowns_status_severity on public.breakdowns(status, severity);
create index if not exists idx_breakdowns_machine on public.breakdowns(machine_id);

-- ============================================================================
-- UPDATED_AT & AUTH PROFILE TRIGGERS
-- ============================================================================
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trg_profiles_updated_at before update on public.profiles
  for each row execute function public.handle_updated_at();
create trigger trg_machines_updated_at before update on public.machines
  for each row execute function public.handle_updated_at();
create trigger trg_schedules_updated_at before update on public.maintenance_schedules
  for each row execute function public.handle_updated_at();
create trigger trg_services_updated_at before update on public.service_records
  for each row execute function public.handle_updated_at();
create trigger trg_breakdowns_updated_at before update on public.breakdowns
  for each row execute function public.handle_updated_at();
create trigger trg_device_tokens_updated_at before update on public.device_tokens
  for each row execute function public.handle_updated_at();

-- Auto-create profile row when a new auth user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    'staff'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Helper function to read current user's role safely in RLS
create or replace function public.current_user_role()
returns user_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.machines enable row level security;
alter table public.maintenance_schedules enable row level security;
alter table public.service_records enable row level security;
alter table public.breakdowns enable row level security;
alter table public.device_tokens enable row level security;

-- Profiles
create policy "profiles_select_authenticated" on public.profiles
  for select to authenticated using (true);
create policy "profiles_update_own" on public.profiles
  for update to authenticated using (auth.uid() = id)
  with check (auth.uid() = id and role = public.current_user_role());
create policy "profiles_admin_all" on public.profiles
  for all to authenticated using (public.current_user_role() = 'admin')
  with check (public.current_user_role() = 'admin');

-- Machines
create policy "machines_select_all" on public.machines
  for select to authenticated using (true);
create policy "machines_admin_write" on public.machines
  for all to authenticated using (public.current_user_role() = 'admin')
  with check (public.current_user_role() = 'admin');
create policy "machines_tech_status_update" on public.machines
  for update to authenticated using (public.current_user_role() = 'technician')
  with check (public.current_user_role() = 'technician');

-- Maintenance schedules
create policy "schedules_select_all" on public.maintenance_schedules
  for select to authenticated using (true);
create policy "schedules_admin_write" on public.maintenance_schedules
  for all to authenticated using (public.current_user_role() = 'admin')
  with check (public.current_user_role() = 'admin');

-- Service records
create policy "services_select_all" on public.service_records
  for select to authenticated using (true);
create policy "services_tech_admin_insert" on public.service_records
  for insert to authenticated
  with check (public.current_user_role() in ('admin', 'technician'));
create policy "services_tech_admin_update" on public.service_records
  for update to authenticated
  using (public.current_user_role() in ('admin', 'technician'))
  with check (public.current_user_role() in ('admin', 'technician'));

-- Breakdowns
create policy "breakdowns_select_all" on public.breakdowns
  for select to authenticated using (true);
create policy "breakdowns_insert_authenticated" on public.breakdowns
  for insert to authenticated
  with check (reported_by = auth.uid());
create policy "breakdowns_tech_admin_update" on public.breakdowns
  for update to authenticated
  using (public.current_user_role() in ('admin', 'technician'))
  with check (public.current_user_role() in ('admin', 'technician'));

-- Device tokens
create policy "device_tokens_own" on public.device_tokens
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
