create function finora_private.expense_valuation(t public.transactions, p_currency text)
returns table (converted numeric, stale boolean) language sql stable set search_path = '' as $$
  select case when t.currency = p_currency then t.amount_minor::numeric
      else round(t.amount_minor * coalesce(captured.rate, fallback.rate), 0) end,
    case when t.currency = p_currency then false else coalesce(
      coalesce(captured.observed_at, fallback.observed_at) < ((t.occurred_on - 7)::timestamp at time zone 'UTC'), false
    ) end
  from (
    select (t.fx_snapshot -> p_currency ->> 'rate')::numeric as rate,
      (t.fx_snapshot -> p_currency ->> 'observed_at')::timestamptz as observed_at
  ) captured
  left join lateral finora_private.fx_quote(t.user_id, t.currency, p_currency, t.occurred_on) fallback
    on t.currency <> p_currency and captured.rate is null;
$$;

create or replace view public.budget_status with (security_invoker = true) as
  select b.*, s.spent_minor, s.unconverted_count, s.stale_rate_count
  from public.budgets b
  cross join lateral (
    select coalesce(sum(e.converted), 0)::text as spent_minor,
      count(*) filter (where e.converted is null) as unconverted_count,
      count(*) filter (where e.stale) as stale_rate_count
    from public.transactions t
    cross join lateral finora_private.expense_valuation(t, b.currency) e
    where t.user_id = b.user_id and t.category_id = b.category_id and t.kind = 'expense'
      and t.occurred_on >= b.month and t.occurred_on < (b.month + interval '1 month')::date
  ) s;

revoke all on function finora_private.expense_valuation(public.transactions, text) from public, anon, authenticated, service_role;
grant execute on function finora_private.expense_valuation(public.transactions, text) to authenticated;
drop function finora_private.expense_in_currency(public.transactions, text);

notify pgrst, 'reload schema';
