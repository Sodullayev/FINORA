alter table public.exchange_rates drop constraint exchange_rates_source_check;
alter table public.exchange_rates add constraint exchange_rates_source_check
  check (source = 'manual' or (source = 'cbu' and base_currency in ('USD', 'EUR') and quote_currency = 'UZS'));
alter table public.exchange_rates add constraint exchange_rates_unique_quote
  unique (user_id, base_currency, quote_currency, observed_at, source);
grant insert (base_currency, quote_currency, rate, source, observed_at) on public.exchange_rates to authenticated;
create policy manual_rate_only on public.exchange_rates as restrictive for insert to authenticated
  with check (source = 'manual');

create function public.store_cbu_exchange_rates(p_user_id uuid, p_rates jsonb) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  added integer;
begin
  if p_user_id is null or jsonb_typeof(p_rates) is distinct from 'array' then
    raise exception 'invalid_exchange_quote' using errcode = '22023';
  end if;
  if jsonb_array_length(p_rates) not between 1 and 2 then
    raise exception 'invalid_exchange_quote' using errcode = '22023';
  end if;
  insert into public.exchange_rates (user_id, base_currency, quote_currency, rate, source, observed_at)
  select p_user_id, q.base_currency, 'UZS', q.rate, 'cbu', q.observed_at
  from jsonb_to_recordset(p_rates) as q(base_currency text, rate numeric, observed_at timestamptz)
  on conflict on constraint exchange_rates_unique_quote do nothing;
  get diagnostics added = row_count;
  return added;
end;
$$;
revoke all on function public.store_cbu_exchange_rates(uuid, jsonb) from public, anon, authenticated, service_role;
grant execute on function public.store_cbu_exchange_rates(uuid, jsonb) to service_role;

-- Quote currency units per source unit, with a fixed 18-place effective rate.
-- A day includes all observations made before the next UTC calendar day.
create function finora_private.fx_leg(p_user uuid, p_from text, p_to text, p_day date)
returns table (rate numeric, source text, observed_at timestamptz)
language sql stable set search_path = '' as $$
  select round(case when r.base_currency = p_from then r.rate
      else numeric '1.00000000000000000000000000000000000000' / r.rate end, 18), r.source, r.observed_at
  from public.exchange_rates r
  where r.user_id = p_user and r.observed_at < ((p_day + 1)::timestamp at time zone 'UTC')
    and (r.base_currency, r.quote_currency) in ((p_from, p_to), (p_to, p_from))
  order by r.observed_at desc, (r.base_currency = p_from) desc, r.created_at desc, r.id desc
  limit 1;
$$;

create function finora_private.fx_quote(p_user uuid, p_from text, p_to text, p_day date)
returns table (rate numeric, source text, observed_at timestamptz)
language sql stable set search_path = '' as $$
  with direct as materialized (
    select q.* from finora_private.fx_leg(p_user, p_from, p_to, p_day) q
  )
  select d.rate, d.source, d.observed_at from direct d
  union all
  select round(a.rate * b.rate, 18),
    case when a.source = b.source then a.source else a.source || '+' || b.source end,
    least(a.observed_at, b.observed_at)
  from finora_private.fx_leg(p_user, p_from, 'UZS', p_day) a
  cross join finora_private.fx_leg(p_user, 'UZS', p_to, p_day) b
  where p_from <> 'UZS' and p_to <> 'UZS' and p_from <> p_to and not exists (select 1 from direct);
$$;

create function finora_private.capture_transaction_fx() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and row(old.currency, old.occurred_on) is not distinct from row(new.currency, new.occurred_on) then
    new.fx_snapshot := old.fx_snapshot;
    return new;
  end if;
  select coalesce(jsonb_object_agg(c.currency,
      jsonb_build_object('rate', q.rate::text, 'source', q.source, 'observed_at', q.observed_at)), '{}'::jsonb)
  into new.fx_snapshot
  from unnest(array['UZS', 'USD', 'EUR']) c(currency)
  cross join lateral finora_private.fx_quote(new.user_id, new.currency, c.currency, new.occurred_on) q
  where c.currency <> new.currency;
  return new;
end;
$$;
create trigger transactions_capture_fx before insert or update of currency, occurred_on on public.transactions
  for each row execute function finora_private.capture_transaction_fx();

create function finora_private.expense_in_currency(t public.transactions, p_currency text) returns numeric
language sql stable set search_path = '' as $$
  select case when t.currency = p_currency then t.amount_minor::numeric else
    round(t.amount_minor * coalesce(
      (t.fx_snapshot -> p_currency ->> 'rate')::numeric,
      (select q.rate from finora_private.fx_quote(t.user_id, t.currency, p_currency, t.occurred_on) q)
    ), 0) end;
$$;

create or replace view public.budget_status with (security_invoker = true) as
  select b.*, s.spent_minor, s.unconverted_count
  from public.budgets b
  cross join lateral (
    select coalesce(sum(e.converted), 0)::text as spent_minor, count(*) filter (where e.converted is null) as unconverted_count
    from (
      select finora_private.expense_in_currency(t, b.currency) as converted
      from public.transactions t where t.user_id = b.user_id and t.category_id = b.category_id and t.kind = 'expense'
        and t.occurred_on >= b.month and t.occurred_on < (b.month + interval '1 month')::date
    ) e
  ) s;

revoke all on function finora_private.fx_leg(uuid, text, text, date), finora_private.fx_quote(uuid, text, text, date),
  finora_private.capture_transaction_fx(), finora_private.expense_in_currency(public.transactions, text)
  from public, anon, authenticated, service_role;
grant execute on function finora_private.fx_leg(uuid, text, text, date), finora_private.fx_quote(uuid, text, text, date),
  finora_private.expense_in_currency(public.transactions, text) to authenticated;

notify pgrst, 'reload schema';
