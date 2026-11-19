alter table public.budgets drop constraint budgets_user_id_category_id_month_currency_key;
alter table public.budgets add constraint budgets_category_month_key unique (user_id, category_id, month);

grant insert (name, kind, currency, opening_balance_minor),
  update (name, kind, currency, opening_balance_minor, archived_at) on public.accounts to authenticated;
grant insert (name, kind, icon, color),
  update (name, kind, icon, color, archived_at) on public.categories to authenticated;
grant insert (kind, account_id, destination_account_id, category_id, currency, amount_minor,
    destination_currency, destination_amount_minor, description, occurred_on, notes, tags, import_key),
  update (kind, account_id, destination_account_id, category_id, currency, amount_minor,
    destination_currency, destination_amount_minor, description, occurred_on, notes, tags),
  delete on public.transactions to authenticated;
grant insert (category_id, month, currency, limit_minor, warning_percent),
  update (category_id, month, currency, limit_minor, warning_percent), delete on public.budgets to authenticated;
grant insert (name, target_minor, currency, target_date, description),
  update (name, target_minor, currency, target_date, description, archived_at) on public.savings_goals to authenticated;
grant insert (goal_id, kind, amount_minor, occurred_on, notes) on public.savings_contributions to authenticated;

create function finora_private.prevent_currency_change() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.currency is distinct from old.currency then
    raise exception 'immutable_currency';
  end if;
  return new;
end;
$$;
create trigger accounts_immutable_currency before update of currency on public.accounts
  for each row execute function finora_private.prevent_currency_change();
create trigger savings_goals_immutable_currency before update of currency on public.savings_goals
  for each row execute function finora_private.prevent_currency_change();

create function finora_private.protect_category_identity() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.kind is distinct from old.kind then
    raise exception 'invalid_category_type';
  end if;
  if new.name is distinct from old.name then
    new.default_key := null;
  end if;
  return new;
end;
$$;
create trigger categories_identity before update of kind, name on public.categories
  for each row execute function finora_private.protect_category_identity();

-- Lock new ledger references against archival until their writing transaction ends.
create function finora_private.require_open_account(p_user uuid, p_id uuid, p_currency text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  account_archived timestamptz;
begin
  select a.archived_at into account_archived from public.accounts a
  where a.user_id = p_user and a.id = p_id and a.currency = p_currency
  for share;
  if not found then
    raise exception 'invalid_account' using errcode = '23503';
  end if;
  if account_archived is not null then
    raise exception 'archived_account';
  end if;
end;
$$;

create function finora_private.require_open_category(p_user uuid, p_id uuid, p_kind text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  chosen_category public.categories%rowtype;
begin
  if p_id is null then
    return;
  end if;
  select c.* into chosen_category from public.categories c
  where c.user_id = p_user and c.id = p_id
  for share;
  if not found then
    raise exception 'invalid_category' using errcode = '23503';
  end if;
  if chosen_category.kind <> p_kind then
    raise exception 'invalid_category_type';
  end if;
  if chosen_category.archived_at is not null then
    raise exception 'archived_category';
  end if;
end;
$$;

create function finora_private.validate_transaction() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or row(new.account_id, new.currency) is distinct from row(old.account_id, old.currency) then
    perform finora_private.require_open_account(new.user_id, new.account_id, new.currency);
  end if;
  if new.kind = 'transfer' and (tg_op = 'INSERT' or
    row(new.kind, new.destination_account_id, new.destination_currency)
      is distinct from row(old.kind, old.destination_account_id, old.destination_currency)) then
    if new.destination_account_id = new.account_id then
      raise exception 'invalid_transfer';
    end if;
    perform finora_private.require_open_account(new.user_id, new.destination_account_id, new.destination_currency);
  end if;
  if tg_op = 'INSERT' or row(new.category_id, new.kind) is distinct from row(old.category_id, old.kind) then
    perform finora_private.require_open_category(new.user_id, new.category_id, new.kind);
  end if;
  return new;
end;
$$;
create trigger transactions_validate before insert or update on public.transactions
  for each row execute function finora_private.validate_transaction();

create function finora_private.sync_transfer() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.kind = 'transfer' then
    insert into public.transfers (user_id, transaction_id, exchange_rate, rate_observed_at)
    values (new.user_id, new.id,
      round(new.destination_amount_minor::numeric(55, 38) / new.amount_minor, 18),
      new.occurred_on::timestamp at time zone 'UTC')
    on conflict (transaction_id) do update
      set exchange_rate = excluded.exchange_rate, rate_observed_at = excluded.rate_observed_at, updated_at = now()
      where row(transfers.exchange_rate, transfers.rate_observed_at)
        is distinct from row(excluded.exchange_rate, excluded.rate_observed_at);
  elsif tg_op = 'UPDATE' and old.kind = 'transfer' then
    delete from public.transfers where transaction_id = new.id and user_id = new.user_id;
  end if;
  return null;
end;
$$;
create trigger transactions_sync_transfer after insert or update on public.transactions
  for each row execute function finora_private.sync_transfer();

create function finora_private.validate_budget() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.category_id is distinct from old.category_id then
    perform finora_private.require_open_category(new.user_id, new.category_id, 'expense');
  end if;
  return new;
end;
$$;
create trigger budgets_validate before insert or update on public.budgets
  for each row execute function finora_private.validate_budget();

create function finora_private.validate_goal_entry() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  goal_archived timestamptz;
  available numeric;
begin
  -- Write the parent tuple to serialize entries, including under repeatable read.
  update public.savings_goals set updated_at = updated_at
  where user_id = new.user_id and id = new.goal_id
  returning archived_at into goal_archived;
  if not found then
    raise exception 'invalid_goal' using errcode = '23503';
  end if;
  if goal_archived is not null then
    raise exception 'archived_goal';
  end if;
  if new.kind = 'withdrawal' then
    select coalesce(sum(case kind when 'contribution' then amount_minor else -amount_minor end), 0)
    into available from public.savings_contributions where user_id = new.user_id and goal_id = new.goal_id;
    if available < new.amount_minor then
      raise exception 'insufficient_savings';
    end if;
  end if;
  return new;
end;
$$;
create trigger savings_contributions_validate before insert on public.savings_contributions
  for each row execute function finora_private.validate_goal_entry();

create function finora_private.audit_ledger_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  event_row jsonb;
  event_user uuid;
begin
  if tg_op = 'UPDATE' and (to_jsonb(new) - 'updated_at') is not distinct from (to_jsonb(old) - 'updated_at') then
    return null;
  end if;
  event_row := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  event_user := (event_row ->> 'user_id')::uuid;
  -- User deletion already removes the audit history by cascade.
  if exists (select 1 from public.profiles where id = event_user) then
    insert into public.audit_logs (user_id, entity_type, entity_id, action)
    values (event_user, tg_table_name, (event_row ->> 'id')::uuid, lower(tg_op));
  end if;
  return null;
end;
$$;

do $$
declare
  relation text;
begin
  foreach relation in array array['accounts', 'categories', 'transactions', 'budgets', 'savings_goals', 'recurring_rules'] loop
    execute format('create trigger z_updated_at before update on public.%I for each row execute function finora_private.set_updated_at()', relation);
  end loop;
  foreach relation in array array['accounts', 'transactions', 'budgets', 'savings_goals', 'savings_contributions', 'recurring_rules', 'exchange_rates'] loop
    execute format('create trigger audit_ledger_change after insert or update or delete on public.%I for each row execute function finora_private.audit_ledger_change()', relation);
  end loop;
end;
$$;

-- Sum in Postgres NUMERIC, then return text to avoid precision loss in JSON clients.
-- Opening balances represent the ledger's balance before the user's earliest entry.
create function finora_private.account_total(p_user uuid, p_account uuid, p_opening bigint, p_before date)
returns text language sql stable set search_path = '' as $$
  select (p_opening + coalesce(sum(postings.delta), 0))::text
  from (
    select case t.kind when 'income' then t.amount_minor else -t.amount_minor end as delta
    from public.transactions t where t.user_id = p_user and t.account_id = p_account
      and (p_before is null or t.occurred_on < p_before)
    union all
    select t.destination_amount_minor
    from public.transactions t where t.user_id = p_user and t.destination_account_id = p_account
      and (p_before is null or t.occurred_on < p_before)
  ) postings;
$$;

create view public.account_balances with (security_invoker = true) as
  select a.*, finora_private.account_total(a.user_id, a.id, a.opening_balance_minor, null) as balance_minor
  from public.accounts a;

create function public.account_balances_before(p_date date)
returns table (id uuid, balance_minor text) language sql stable set search_path = '' as $$
  select a.id, finora_private.account_total(a.user_id, a.id, a.opening_balance_minor, p_date)
  from public.accounts a
  where a.user_id = (select auth.uid());
$$;

create view public.savings_goal_balances with (security_invoker = true) as
  select g.*, s.saved_minor
  from public.savings_goals g
  cross join lateral (
    select coalesce(sum(case e.kind when 'contribution' then e.amount_minor else -e.amount_minor end), 0)::text as saved_minor
    from public.savings_contributions e where e.user_id = g.user_id and e.goal_id = g.id
  ) s;

create view public.budget_status with (security_invoker = true) as
  select b.*, s.spent_minor, s.unconverted_count
  from public.budgets b
  cross join lateral (
    select coalesce(sum(t.amount_minor) filter (where t.currency = b.currency), 0)::text as spent_minor,
      count(*) filter (where t.currency <> b.currency) as unconverted_count
    from public.transactions t where t.user_id = b.user_id and t.category_id = b.category_id and t.kind = 'expense'
      and t.occurred_on >= b.month and t.occurred_on < (b.month + interval '1 month')::date
  ) s;

revoke all on public.account_balances, public.budget_status, public.savings_goal_balances from public, anon, authenticated, service_role;
grant select on public.account_balances, public.budget_status, public.savings_goal_balances to authenticated;
revoke all on function public.account_balances_before(date) from public, anon, authenticated, service_role;
grant execute on function public.account_balances_before(date) to authenticated;
revoke all on all functions in schema finora_private from public, anon, authenticated, service_role;
grant execute on function finora_private.valid_tags(text[]),
  finora_private.account_total(uuid, uuid, bigint, date) to authenticated;

notify pgrst, 'reload schema';
