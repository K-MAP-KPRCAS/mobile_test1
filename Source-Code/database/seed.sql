-- TransitPulse Sample Seed Data
-- Run after 001_initial_schema.sql and 002_workshops_types_notifications.sql

insert into public.workshops (id, name, address, phone, email)
values (
  '11111111-1111-4111-8111-111111111111',
  'Central Workshop',
  '100 Industrial Road',
  '+1-555-0100',
  'operations@transitpulse.local'
) on conflict (id) do nothing;

insert into public.service_types (workshop_id, name, description, default_interval_days)
values
  ('11111111-1111-4111-8111-111111111111', 'Preventive Maintenance', 'Scheduled inspection and upkeep', 30),
  ('11111111-1111-4111-8111-111111111111', 'Repair', 'Corrective repair work', null),
  ('11111111-1111-4111-8111-111111111111', 'Inspection', 'Safety and condition inspection', 90)
on conflict (workshop_id, name) do nothing;

insert into public.machines (workshop_id, asset_code, name, category, location, manufacturer, model_number, status, install_date, operating_hours, notes)
values
  ('11111111-1111-4111-8111-111111111111', 'MCH-101', 'CNC Lathe Alpha', 'Machining', 'Bay A1', 'Haas', 'ST-20', 'operational', '2022-03-15', 2450.5, 'Primary turning center for shafts'),
  ('11111111-1111-4111-8111-111111111111', 'MCH-102', 'Hydraulic Press 50T', 'Pressing', 'Bay B2', 'Enerpac', 'HP-50', 'maintenance_due', '2021-08-10', 3120.0, 'Check hydraulic seals at next service'),
  ('11111111-1111-4111-8111-111111111111', 'MCH-103', 'Air Compressor Rotary', 'Utilities', 'Utility Room', 'Atlas Copco', 'GA-15', 'operational', '2023-01-20', 1890.0, 'Supplies shop pneumatic line'),
  ('11111111-1111-4111-8111-111111111111', 'MCH-104', 'TIG Welding Station 2', 'Fabrication', 'Bay C1', 'Miller', 'Syncrowave 250', 'under_maintenance', '2020-11-05', 4020.0, 'Torch cooling hose replacement in progress'),
  ('11111111-1111-4111-8111-111111111111', 'MCH-105', 'Vertical Milling Machine', 'Machining', 'Bay A3', 'Bridgeport', 'Series I', 'out_of_service', '2019-06-18', 5610.0, 'Spindle bearing fault reported')
on conflict (asset_code) do nothing;

-- Sample maintenance schedules referencing asset codes
insert into public.maintenance_schedules (
  workshop_id,
  service_type_id,
  machine_id,
  title,
  description,
  interval_days,
  last_serviced_date,
  next_due_date,
  reminder_days_before
)
select
  '11111111-1111-4111-8111-111111111111',
  st.id,
  m.id,
  s.title,
  s.description,
  s.interval_days,
  s.last_serviced_date,
  s.next_due_date,
  s.reminder_days_before
from (values
  ('MCH-101', 'Lubrication & Chuck Inspection', 'Grease chuck jaws and verify coolant concentration', 30, current_date - interval '25 days', (current_date + interval '5 days')::date, 3),
  ('MCH-102', 'Hydraulic Oil & Seal Check', 'Inspect pressure hoses, seals, and filter element', 90, current_date - interval '92 days', (current_date - interval '2 days')::date, 7),
  ('MCH-103', 'Air Filter & Moisture Drain', 'Replace intake filter and drain receiver tank', 60, current_date - interval '40 days', (current_date + interval '20 days')::date, 5),
  ('MCH-104', 'Ground Clamp & Cable Test', 'Check insulation, connectors, and gas flow rate', 45, current_date - interval '30 days', (current_date + interval '15 days')::date, 3)
) as s(asset_code, title, description, interval_days, last_serviced_date, next_due_date, reminder_days_before)
join public.machines m on m.asset_code = s.asset_code
join public.service_types st
  on st.workshop_id = '11111111-1111-4111-8111-111111111111'
 and st.name = 'Preventive Maintenance';
