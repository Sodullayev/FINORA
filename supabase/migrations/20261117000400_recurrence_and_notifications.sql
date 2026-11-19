grant insert (kind, account_id, category_id, currency, amount_minor, description, notes, tags, cadence, starts_on, paused),
  update (kind, account_id, category_id, currency, amount_minor, description, notes, tags, cadence, starts_on, paused),
  delete on public.recurring_rules to authenticated;
grant update (read_at), delete on public.notifications to authenticated;

create function finora_private.next_occurrence(p_anchor date, p_cadence text, p_earliest date) returns date
language plpgsql immutable strict set search_path = '' as $$
declare
  periods integer;
  candidate date;
begin
  if p_earliest <= p_anchor then
    return p_anchor;
  end if;
  case p_cadence
    when 'daily' then return p_earliest;
    when 'weekly' then return p_anchor + (((p_earliest - p_anchor + 6) / 7) * 7);
    when 'monthly' then
      periods := 12 * (extract(year from p_earliest) - extract(year from p_anchor))::integer
        + (extract(month from p_earliest) - extract(month from p_anchor))::integer;
      candidate := (p_anchor + make_interval(months => periods))::date;
      if candidate < p_earliest then
        candidate := (p_anchor + make_interval(months => periods + 1))::date;
      end if;
      return candidate;
    when 'yearly' then
      periods := (extract(year from p_earliest) - extract(year from p_anchor))::integer;
      candidate := (p_anchor + make_interval(years => periods))::date;
      if candidate < p_earliest then
        candidate := (p_anchor + make_interval(years => periods + 1))::date;
      end if;
      return candidate;
    else raise exception 'invalid_recurring_schedule';
  end case;
end;
$$;

create function finora_private.validate_recurring_rule() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'Asia/Samarkand')::date;
  resuming boolean := tg_op = 'UPDATE' and old.paused and not new.paused;
begin
  if tg_op = 'INSERT' or resuming or row(new.account_id, new.currency) is distinct from row(old.account_id, old.currency) then
    perform finora_private.require_open_account(new.user_id, new.account_id, new.currency);
  end if;
  if tg_op = 'INSERT' or resuming or row(new.category_id, new.kind) is distinct from row(old.category_id, old.kind) then
    perform finora_private.require_open_category(new.user_id, new.category_id, new.kind);
  end if;
  if tg_op = 'INSERT' then
    new.next_on := new.starts_on;
  elsif row(new.starts_on, new.cadence) is distinct from row(old.starts_on, old.cadence) then
    new.next_on := finora_private.next_occurrence(new.starts_on, new.cadence, today);
  elsif resuming then
    new.next_on := finora_private.next_occurrence(new.starts_on, new.cadence, greatest(today, old.next_on));
  end if;
  return new;
end;
$$;
create trigger recurring_rules_validate before insert or update on public.recurring_rules
  for each row execute function finora_private.validate_recurring_rule();

-- Remember deliveries after users delete individual notifications. This table is never exposed via the Data API.
create table finora_private.notification_deliveries (
  user_id uuid not null references public.profiles(id) on delete cascade,
  delivery_key text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, delivery_key)
);
alter table finora_private.notification_deliveries enable row level security;
revoke all on finora_private.notification_deliveries from public, anon, authenticated, service_role;

create function finora_private.deliver_notice(p_user uuid, p_channel text, p_key text, p_type text, p_payload jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles p where p.id = p_user and p.notification_preferences -> p_channel = 'true'::jsonb) then
    return false;
  end if;
  insert into finora_private.notification_deliveries(user_id, delivery_key) values (p_user, p_key)
  on conflict do nothing;
  if not found then
    return false;
  end if;
  insert into public.notifications(user_id, type, payload) values (p_user, p_type, p_payload);
  return true;
end;
$$;

create function finora_private.check_budget_notice(p_budget uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  budget record;
  notice text;
  percent numeric;
begin
  select b.id, b.user_id, b.month, b.limit_minor, b.warning_percent, b.spent_minor, b.unconverted_count,
    c.name, c.default_key into budget
  from public.budget_status b
  join public.profiles p on p.id = b.user_id and p.notification_preferences -> 'budgets' = 'true'::jsonb
  join public.categories c on c.id = b.category_id and c.user_id = b.user_id
  where b.id = p_budget;
  if not found then
    return false;
  end if;
  if budget.spent_minor::numeric > budget.limit_minor then
    notice := 'budget_exceeded';
  elsif budget.spent_minor::numeric * 100 >= budget.limit_minor::numeric * budget.warning_percent then
    notice := 'budget_threshold';
  else
    return false;
  end if;
  percent := round(budget.spent_minor::numeric * 100 / budget.limit_minor, 1);
  return finora_private.deliver_notice(budget.user_id, 'budgets', notice || ':' || budget.id || ':' || budget.month,
    notice, jsonb_strip_nulls(jsonb_build_object('budget_id', budget.id, 'name', budget.name,
      'category_key', budget.default_key, 'date', budget.month, 'percent', percent,
      'partial', budget.unconverted_count > 0)));
end;
$$;

create function finora_private.on_budget_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.month = date_trunc('month', now() at time zone 'Asia/Samarkand')::date then
    perform finora_private.check_budget_notice(new.id);
  end if;
  return null;
end;
$$;
create trigger budgets_notify after insert or update on public.budgets
  for each row execute function finora_private.on_budget_change();

-- Run budget checks once per matching budget per mutation statement, including bulk CSV imports.
create function finora_private.on_expenses_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  budget_id uuid;
  current_month date := date_trunc('month', now() at time zone 'Asia/Samarkand')::date;
begin
  for budget_id in
    select distinct b.id from changed_entries t
    join public.budgets b on b.user_id = t.user_id and b.category_id = t.category_id and b.month = current_month
    where t.kind = 'expense' and t.occurred_on >= current_month and t.occurred_on < (current_month + interval '1 month')::date
  loop
    perform finora_private.check_budget_notice(budget_id);
  end loop;
  return null;
end;
$$;
create trigger transactions_notify_insert after insert on public.transactions
  referencing new table as changed_entries for each statement execute function finora_private.on_expenses_change();
create trigger transactions_notify_update after update on public.transactions
  referencing new table as changed_entries for each statement execute function finora_private.on_expenses_change();

create function finora_private.check_goal_notice(p_goal uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  goal record;
begin
  select g.id, g.user_id, g.name into goal
  from public.savings_goal_balances g
  where g.id = p_goal and g.archived_at is null and g.saved_minor::numeric >= g.target_minor;
  if not found then
    return false;
  end if;
  return finora_private.deliver_notice(goal.user_id, 'goals', 'goal_completed:' || goal.id,
    'goal_completed', jsonb_build_object('goal_id', goal.id, 'name', goal.name));
end;
$$;

create function finora_private.on_savings_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'savings_goals' then
    perform finora_private.check_goal_notice(new.id);
  else
    perform finora_private.check_goal_notice(new.goal_id);
  end if;
  return null;
end;
$$;
create trigger savings_goals_notify after update of target_minor on public.savings_goals
  for each row execute function finora_private.on_savings_change();
create trigger savings_contributions_notify after insert on public.savings_contributions
  for each row execute function finora_private.on_savings_change();

create function finora_private.on_reference_archive() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.archived_at is not null or new.archived_at is null then
    return null;
  end if;
  -- A rule currently running validates its references after locking them; avoid cycling row locks with it.
  if tg_table_name = 'accounts' then
    update public.recurring_rules set paused = true where id in (
      select r.id from public.recurring_rules r where r.user_id = new.user_id and r.account_id = new.id and not r.paused
      for update skip locked);
  else
    update public.recurring_rules set paused = true where id in (
      select r.id from public.recurring_rules r where r.user_id = new.user_id and r.category_id = new.id and not r.paused
      for update skip locked);
  end if;
  return null;
end;
$$;
create trigger accounts_pause_recurring after update of archived_at on public.accounts
  for each row execute function finora_private.on_reference_archive();
create trigger categories_pause_recurring after update of archived_at on public.categories
  for each row execute function finora_private.on_reference_archive();

create function finora_private.on_account_event() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  event text;
  delivery_key text;
begin
  if tg_op = 'INSERT' then
    event := 'created';
    delivery_key := 'account_created:' || new.id;
  elsif old.archived_at is null and new.archived_at is not null then
    event := 'archived';
    delivery_key := 'account_archived:' || new.id || ':' || pg_current_xact_id();
  elsif old.archived_at is not null and new.archived_at is null then
    event := 'reopened';
    delivery_key := 'account_reopened:' || new.id || ':' || pg_current_xact_id();
  else
    return null;
  end if;
  perform finora_private.deliver_notice(new.user_id, 'account', delivery_key, 'account_event',
    jsonb_build_object('account_id', new.id, 'name', new.name, 'event', event));
  return null;
end;
$$;
create trigger accounts_notify after insert or update of archived_at on public.accounts
  for each row execute function finora_private.on_account_event();

create index budgets_schedule_idx on public.budgets(month, id);

create function public.run_finora_automation(p_today date default (now() at time zone 'Asia/Samarkand')::date)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  rule_row public.recurring_rules%rowtype;
  due date;
  offset_count integer;
  entry_id uuid;
  budget_id uuid;
  generated integer := 0;
  upcoming_notices integer := 0;
  budget_notices integer := 0;
begin
  if p_today is null or not isfinite(p_today) then
    raise exception 'invalid_recurring_schedule' using errcode = '22023';
  end if;
  for rule_row in
    select r.* from public.recurring_rules r where not r.paused and r.next_on <= p_today
    order by r.next_on, r.id limit 250 for update skip locked
  loop
    exit when generated >= 1000;
    begin
      perform finora_private.require_open_account(rule_row.user_id, rule_row.account_id, rule_row.currency);
      perform finora_private.require_open_category(rule_row.user_id, rule_row.category_id, rule_row.kind);
    exception when raise_exception then
      if sqlerrm not in ('archived_account', 'archived_category') then
        raise;
      end if;
      update public.recurring_rules set paused = true where id = rule_row.id;
      continue;
    end;

    due := rule_row.next_on;
    offset_count := 0;
    while due <= p_today and offset_count < 100 and generated < 1000 loop
      if not exists (select 1 from public.recurring_occurrences o where o.rule_id = rule_row.id and o.occurred_on = due) then
        insert into public.transactions (user_id, kind, account_id, category_id, currency, amount_minor,
          description, occurred_on, notes, tags)
        values (rule_row.user_id, rule_row.kind, rule_row.account_id, rule_row.category_id, rule_row.currency,
          rule_row.amount_minor, rule_row.description, due, rule_row.notes, rule_row.tags)
        returning id into entry_id;
        insert into public.recurring_occurrences (user_id, rule_id, transaction_id, occurred_on)
        values (rule_row.user_id, rule_row.id, entry_id, due);
        generated := generated + 1;
      end if;
      due := finora_private.next_occurrence(rule_row.starts_on, rule_row.cadence, due + 1);
      offset_count := offset_count + 1;
    end loop;
    update public.recurring_rules set next_on = due where id = rule_row.id;
  end loop;

  for rule_row in
    select r.* from public.recurring_rules r
    join public.profiles p on p.id = r.user_id and p.notification_preferences -> 'recurring' = 'true'::jsonb
    join public.accounts a on a.id = r.account_id and a.user_id = r.user_id and a.archived_at is null
    left join public.categories c on c.id = r.category_id and c.user_id = r.user_id
    where not r.paused and r.next_on > p_today and r.next_on <= p_today + 7 and c.archived_at is null
      and not exists (select 1 from finora_private.notification_deliveries d where d.user_id = r.user_id
        and d.delivery_key = 'recurring_upcoming:' || r.id || ':' || r.next_on)
    order by r.next_on, r.id limit 1000
  loop
    if finora_private.deliver_notice(rule_row.user_id, 'recurring',
      'recurring_upcoming:' || rule_row.id || ':' || rule_row.next_on, 'recurring_upcoming',
      jsonb_build_object('rule_id', rule_row.id, 'name', rule_row.description, 'date', rule_row.next_on)) then
      upcoming_notices := upcoming_notices + 1;
    end if;
  end loop;

  for budget_id in select b.id from public.budgets b where b.month = date_trunc('month', p_today)::date loop
    if finora_private.check_budget_notice(budget_id) then
      budget_notices := budget_notices + 1;
    end if;
  end loop;
  return jsonb_build_object('generated', generated, 'upcoming_notices', upcoming_notices, 'budget_notices', budget_notices);
end;
$$;
revoke all on function public.run_finora_automation(date) from public, anon, authenticated, service_role;
grant execute on function public.run_finora_automation(date) to service_role;
revoke all on function finora_private.next_occurrence(date, text, date), finora_private.validate_recurring_rule(),
  finora_private.deliver_notice(uuid, text, text, text, jsonb), finora_private.check_budget_notice(uuid),
  finora_private.on_budget_change(), finora_private.on_expenses_change(), finora_private.check_goal_notice(uuid),
  finora_private.on_savings_change(), finora_private.on_reference_archive(), finora_private.on_account_event()
  from public, anon, authenticated, service_role;

notify pgrst, 'reload schema';
