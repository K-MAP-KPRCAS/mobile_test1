-- TransitPulse notification scheduling and deduplication

alter table public.notifications
  add column if not exists source_key text,
  add column if not exists scheduled_for timestamptz;

create unique index if not exists idx_notifications_source_key
  on public.notifications(recipient_id, source_key)
  where source_key is not null;

create or replace function public.create_workshop_notification(
  p_workshop_id uuid,
  p_recipient_id uuid,
  p_type notification_type,
  p_title text,
  p_message text,
  p_entity_type text default null,
  p_entity_id uuid default null,
  p_source_key text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  notification_id uuid;
begin
  insert into public.notifications (
    workshop_id,
    recipient_id,
    type,
    title,
    message,
    entity_type,
    entity_id,
    source_key
  )
  values (
    p_workshop_id,
    p_recipient_id,
    p_type,
    p_title,
    p_message,
    p_entity_type,
    p_entity_id,
    p_source_key
  )
  on conflict (recipient_id, source_key) where source_key is not null
  do update set
    title = excluded.title,
    message = excluded.message,
    status = case
      when public.notifications.status = 'archived' then 'archived'
      else 'unread'
    end,
    created_at = now()
  returning id into notification_id;

  return notification_id;
end;
$$;
