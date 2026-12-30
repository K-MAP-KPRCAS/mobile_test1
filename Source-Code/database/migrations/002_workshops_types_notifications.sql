-- TransitPulse Data Integration
-- Run after 001_initial_schema.sql.

do $$ begin
  create type notification_type as enum (
    'maintenance_due',
    'breakdown_reported',
    'breakdown_resolved',
    'service_completed',
    'system'
  );
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type notification_status as enum ('unread', 'read', 'archived');
exception
  when duplicate_object then null;
end $$;

create table if not exists public.workshops (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address text not null default '',
  phone text,
  email text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.workshop_members (
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  role user_role not null default 'staff',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (workshop_id, profile_id)
);

create table if not exists public.service_types (
  id uuid primary key default gen_random_uuid(),
  workshop_id uuid references public.workshops(id) on delete cascade,
  name text not null,
  description text,
  default_interval_days integer check (default_interval_days is null or default_interval_days > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workshop_id, name)
);

alter table public.profiles
  add column if not exists workshop_id uuid references public.workshops(id) on delete set null;

alter table public.machines
  add column if not exists workshop_id uuid references public.workshops(id) on delete cascade;

alter table public.maintenance_schedules
  add column if not exists workshop_id uuid references public.workshops(id) on delete cascade,
  add column if not exists service_type_id uuid references public.service_types(id) on delete set null;

alter table public.service_records
  add column if not exists workshop_id uuid references public.workshops(id) on delete cascade,
  add column if not exists service_type_id uuid references public.service_types(id) on delete set null;

alter table public.breakdowns
  add column if not exists workshop_id uuid references public.workshops(id) on delete cascade;

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  type notification_type not null,
  status notification_status not null default 'unread',
  title text not null,
  message text not null,
  entity_type text,
  entity_id uuid,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_workshop_members_profile
  on public.workshop_members(profile_id, is_active);
create index if not exists idx_machines_workshop
  on public.machines(workshop_id, status);
create index if not exists idx_service_types_workshop
  on public.service_types(workshop_id, is_active);
create index if not exists idx_schedules_workshop_due
  on public.maintenance_schedules(workshop_id, next_due_date, is_active);
create index if not exists idx_services_workshop_date
  on public.service_records(workshop_id, service_date desc);
create index if not exists idx_breakdowns_workshop
  on public.breakdowns(workshop_id, status);
create index if not exists idx_notifications_recipient
  on public.notifications(recipient_id, status, created_at desc);

create trigger trg_workshops_updated_at before update on public.workshops
  for each row execute function public.handle_updated_at();
create trigger trg_service_types_updated_at before update on public.service_types
  for each row execute function public.handle_updated_at();

create or replace function public.user_workshop_ids()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select workshop_id
  from public.workshop_members
  where profile_id = auth.uid()
    and is_active = true;
$$;

-- Create a default workshop and membership for every new Supabase auth user.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  workshop uuid;
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    'staff'
  )
  on conflict (id) do nothing;

  insert into public.workshops (name)
  values (coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)) || '''s Workshop')
  returning id into workshop;

  insert into public.workshop_members (workshop_id, profile_id, role)
  values (workshop, new.id, 'staff')
  on conflict (workshop_id, profile_id) do nothing;

  update public.profiles
  set workshop_id = workshop
  where id = new.id;

  return new;
end;
$$;

alter table public.workshops enable row level security;
alter table public.workshop_members enable row level security;
alter table public.service_types enable row level security;
alter table public.notifications enable row level security;

drop policy if exists "workshops_select_members" on public.workshops;
create policy "workshops_select_members" on public.workshops
  for select to authenticated
  using (id in (select public.user_workshop_ids()));

drop policy if exists "workshops_admin_update" on public.workshops;
create policy "workshops_admin_update" on public.workshops
  for update to authenticated
  using (
    id in (select public.user_workshop_ids())
    and public.current_user_role() = 'admin'
  )
  with check (
    id in (select public.user_workshop_ids())
    and public.current_user_role() = 'admin'
  );

drop policy if exists "workshop_members_select" on public.workshop_members;
create policy "workshop_members_select" on public.workshop_members
  for select to authenticated
  using (
    workshop_id in (select public.user_workshop_ids())
    or profile_id = auth.uid()
  );

drop policy if exists "workshop_members_admin_manage" on public.workshop_members;
create policy "workshop_members_admin_manage" on public.workshop_members
  for all to authenticated
  using (
    workshop_id in (select public.user_workshop_ids())
    and public.current_user_role() = 'admin'
  )
  with check (
    workshop_id in (select public.user_workshop_ids())
    and public.current_user_role() = 'admin'
  );

drop policy if exists "service_types_select_members" on public.service_types;
create policy "service_types_select_members" on public.service_types
  for select to authenticated
  using (workshop_id in (select public.user_workshop_ids()));

drop policy if exists "service_types_admin_manage" on public.service_types;
create policy "service_types_admin_manage" on public.service_types
  for all to authenticated
  using (
    workshop_id in (select public.user_workshop_ids())
    and public.current_user_role() = 'admin'
  )
  with check (
    workshop_id in (select public.user_workshop_ids())
    and public.current_user_role() = 'admin'
  );

drop policy if exists "notifications_owner" on public.notifications;
create policy "notifications_owner" on public.notifications
  for all to authenticated
  using (recipient_id = auth.uid())
  with check (recipient_id = auth.uid());

-- Workshop-scoped policies for existing data.
drop policy if exists "machines_select_all" on public.machines;
create policy "machines_select_workshop" on public.machines
  for select to authenticated
  using (workshop_id in (select public.user_workshop_ids()));

drop policy if exists "machines_admin_write" on public.machines;
create policy "machines_admin_write" on public.machines
  for all to authenticated
  using (
    workshop_id in (select public.user_workshop_ids())
    and public.current_user_role() = 'admin'
  )

drop policy if exists "machines_tech_status_update" on public.machines;
create policy "machines_tech_status_update" on public.machines
  for update to authenticated
  using (
    workshop_id in (select public.user_workshop_ids())
    and public.current_user_role() = 'technician'
  )
  with check (
    workshop_id in (select public.user_workshop_ids())
    and public.current_user_role() = 'technician'
  );
  with check (
    workshop_id in (select public.user_workshop_ids())
    and public.current_user_role() = 'admin'
  );

drop policy if exists "schedules_select_all" on public.maintenance_schedules;
create policy "schedules_select_workshop" on public.maintenance_schedules
  for select to authenticated
  using (workshop_id in (select public.user_workshop_ids()));

drop policy if exists "schedules_admin_write" on public.maintenance_schedules;
create policy "schedules_admin_write" on public.maintenance_schedules
  for all to authenticated
  using (
    workshop_id in (select public.user_workshop_ids())
    and public.current_user_role() = 'admin'
  )
  with check (
    workshop_id in (select public.user_workshop_ids())
    and public.current_user_role() = 'admin'
  );

drop policy if exists "services_select_all" on public.service_records;
create policy "services_select_workshop" on public.service_records
  for select to authenticated
  using (workshop_id in (select public.user_workshop_ids()));

drop policy if exists "services_tech_admin_insert" on public.service_records;
create policy "services_tech_admin_insert" on public.service_records
  for insert to authenticated
  with check (
    workshop_id in (select public.user_workshop_ids())
    and public.current_user_role() in ('admin', 'technician')
  );

drop policy if exists "services_tech_admin_update" on public.service_records;
create policy "services_tech_admin_update" on public.service_records
  for update to authenticated
  using (
    workshop_id in (select public.user_workshop_ids())
    and public.current_user_role() in ('admin', 'technician')
  )
  with check (
    workshop_id in (select public.user_workshop_ids())
    and public.current_user_role() in ('admin', 'technician')
  );

drop policy if exists "breakdowns_select_all" on public.breakdowns;
create policy "breakdowns_select_workshop" on public.breakdowns
  for select to authenticated
  using (workshop_id in (select public.user_workshop_ids()));

drop policy if exists "breakdowns_insert_authenticated" on public.breakdowns;
create policy "breakdowns_insert_authenticated" on public.breakdowns
  for insert to authenticated
  with check (
    reported_by = auth.uid()
    and workshop_id in (select public.user_workshop_ids())
  );

drop policy if exists "breakdowns_tech_admin_update" on public.breakdowns;
create policy "breakdowns_tech_admin_update" on public.breakdowns
  for update to authenticated
  using (
    workshop_id in (select public.user_workshop_ids())
    and public.current_user_role() in ('admin', 'technician')
  )
  with check (
    workshop_id in (select public.user_workshop_ids())
    and public.current_user_role() in ('admin', 'technician')
  );
