-- TransitPulse service history remarks

alter table public.service_records
  add column if not exists remarks text;
