-- TransitPulse maintenance scheduling fields

do $$ begin
  create type maintenance_status as enum ('scheduled', 'in_progress', 'completed', 'overdue', 'cancelled');
exception
  when duplicate_object then null;
end $$;

alter table public.maintenance_schedules
  add column if not exists assigned_technician_id uuid references public.profiles(id) on delete set null,
  add column if not exists status maintenance_status not null default 'scheduled';

create index if not exists idx_schedules_technician_due
  on public.maintenance_schedules(assigned_technician_id, next_due_date);
