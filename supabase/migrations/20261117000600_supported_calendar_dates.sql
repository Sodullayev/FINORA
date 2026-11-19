-- Match the four-digit Gregorian date range accepted by Finora's forms and report filters.
alter table public.transactions add constraint transactions_supported_date
  check (occurred_on between date '0001-01-01' and date '9999-12-31');
alter table public.budgets add constraint budgets_supported_month
  check (month between date '0001-01-01' and date '9999-12-31');
alter table public.savings_goals add constraint savings_goals_supported_target_date
  check (target_date between date '0001-01-01' and date '9999-12-31');
alter table public.savings_contributions add constraint savings_contributions_supported_date
  check (occurred_on between date '0001-01-01' and date '9999-12-31');
alter table public.recurring_rules add constraint recurring_rules_supported_start_date
  check (starts_on between date '0001-01-01' and date '9999-12-31');
alter table public.exchange_rates add constraint exchange_rates_supported_observation
  check (observed_at >= timestamptz '0001-01-01 00:00:00+00'
     and observed_at < timestamptz '10000-01-01 00:00:00+00');
