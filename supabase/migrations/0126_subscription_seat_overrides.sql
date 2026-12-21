-- ============================================================================
-- 0126_subscription_seat_overrides.sql
--
-- Adds explicit platform-admin seat overrides to a clinic subscription.
-- A NULL override means "use the plan limit", so existing clinics are
-- unchanged. Only platform admins may write these columns: the subscription
-- guard treats them as immutable for clinic members.
-- ============================================================================

alter table public.subscriptions
  add column if not exists doctor_seat_override integer,
  add column if not exists team_seat_override integer;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'subscriptions_doctor_seat_override_nonnegative'
  ) then
    alter table public.subscriptions
      add constraint subscriptions_doctor_seat_override_nonnegative
      check (doctor_seat_override is null or doctor_seat_override >= 0);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'subscriptions_team_seat_override_nonnegative'
  ) then
    alter table public.subscriptions
      add constraint subscriptions_team_seat_override_nonnegative
      check (team_seat_override is null or team_seat_override >= 0);
  end if;
end $$;

create or replace function public.subscriptions_guard()
returns trigger
language plpgsql
set search_path = public, auth
as $$
begin
  if public.is_platform_admin() or public.is_service_role() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.status is distinct from 'pending_payment'
       or new.current_period_start is not null
       or new.current_period_end is not null
       or new.doctor_seat_override is not null
       or new.team_seat_override is not null then
      raise exception using errcode = '42501', message = 'SUBSCRIPTION_INSERT_NOT_ALLOWED';
    end if;
    return new;
  end if;

  -- UPDATE: plan, period and manual seat overrides are platform-admin fields.
  if new.plan_id is distinct from old.plan_id
     or new.current_period_start is distinct from old.current_period_start
     or new.current_period_end is distinct from old.current_period_end
     or new.doctor_seat_override is distinct from old.doctor_seat_override
     or new.team_seat_override is distinct from old.team_seat_override then
    raise exception using errcode = '42501', message = 'SUBSCRIPTION_FIELDS_IMMUTABLE';
  end if;

  if new.status is distinct from old.status then
    if not (old.status in ('pending_payment', 'payment_submitted', 'rejected', 'expired')
            and new.status = 'payment_submitted') then
      raise exception using errcode = '42501', message = 'SUBSCRIPTION_STATUS_TRANSITION_NOT_ALLOWED';
    end if;
  end if;

  return new;
end;
$$;
