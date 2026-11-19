create schema finora_private;
revoke all on schema finora_private from public, anon, authenticated;
grant usage on schema finora_private to authenticated;

create function finora_private.valid_tags(p_tags text[]) returns boolean
language sql immutable strict set search_path = '' as $$
  select coalesce(array_ndims(p_tags), 1) = 1
    and cardinality(p_tags) <= 20
    and coalesce((select bool_and(value is not null and char_length(btrim(value)) between 1 and 36)
                  from unnest(p_tags) as tag(value)), true);
$$;
revoke all on function finora_private.valid_tags(text[]) from public, anon, authenticated;
grant execute on function finora_private.valid_tags(text[]) to authenticated;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (char_length(btrim(display_name)) between 1 and 100),
  locale text not null default 'uz' check (locale in ('uz', 'en', 'ru')),
  base_currency text not null default 'UZS' check (base_currency in ('UZS', 'USD', 'EUR')),
  theme text not null default 'dark' check (theme in ('system', 'light', 'dark')),
  notification_preferences jsonb not null default '{"budgets":true,"recurring":true,"goals":true,"account":true}'::jsonb
    check (jsonb_typeof(notification_preferences) = 'object'
      and notification_preferences ?& array['budgets', 'recurring', 'goals', 'account']
      and notification_preferences - array['budgets', 'recurring', 'goals', 'account'] = '{}'::jsonb
      and jsonb_typeof(notification_preferences -> 'budgets') = 'boolean'
      and jsonb_typeof(notification_preferences -> 'recurring') = 'boolean'
      and jsonb_typeof(notification_preferences -> 'goals') = 'boolean'
      and jsonb_typeof(notification_preferences -> 'account') = 'boolean'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 100),
  kind text not null check (kind in ('cash', 'bank', 'debit_card', 'savings', 'other')),
  currency text not null check (currency in ('UZS', 'USD', 'EUR')),
  opening_balance_minor bigint not null default 0 check (opening_balance_minor between -100000000000000 and 100000000000000),
  archived_at timestamptz check (isfinite(archived_at)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id, currency)
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 100),
  kind text not null check (kind in ('income', 'expense')),
  icon text not null default 'ellipsis' check (icon ~ '^[a-z][a-z0-9-]{0,49}$'),
  color text not null default '#8B5CF6' check (color ~ '^#[0-9a-fA-F]{6}$'),
  default_key text,
  archived_at timestamptz check (isfinite(archived_at)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id, kind),
  unique (user_id, default_key)
);

-- A transfer is one ledger event with both postings. Its companion row records the actual exchange.
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('income', 'expense', 'transfer')),
  account_id uuid not null,
  destination_account_id uuid,
  category_id uuid,
  currency text not null check (currency in ('UZS', 'USD', 'EUR')),
  amount_minor bigint not null check (amount_minor between 1 and 100000000000000),
  destination_currency text check (destination_currency in ('UZS', 'USD', 'EUR')),
  destination_amount_minor bigint check (destination_amount_minor between 1 and 100000000000000),
  description text not null check (char_length(btrim(description)) between 1 and 200),
  occurred_on date not null check (isfinite(occurred_on)),
  notes text check (char_length(notes) <= 2000),
  tags text[] not null default '{}' check (finora_private.valid_tags(tags)),
  import_key text check (import_key ~ '^[0-9a-f]{64}$'),
  fx_snapshot jsonb not null default '{}'::jsonb check (jsonb_typeof(fx_snapshot) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id),
  unique (user_id, import_key),
  foreign key (user_id, account_id, currency) references public.accounts(user_id, id, currency),
  foreign key (user_id, destination_account_id, destination_currency) references public.accounts(user_id, id, currency),
  foreign key (user_id, category_id, kind) references public.categories(user_id, id, kind),
  check (
    (kind = 'transfer' and category_id is null and destination_account_id is not null
      and destination_account_id <> account_id and destination_currency is not null
      and destination_amount_minor is not null and (currency <> destination_currency or amount_minor = destination_amount_minor))
    or (kind <> 'transfer' and destination_account_id is null and destination_currency is null and destination_amount_minor is null)
  )
);
create index transactions_date_idx on public.transactions(user_id, occurred_on desc, id desc);
create index transactions_account_idx on public.transactions(user_id, account_id, occurred_on desc);
create index transactions_destination_idx on public.transactions(user_id, destination_account_id, occurred_on desc) where destination_account_id is not null;
create index transactions_category_idx on public.transactions(user_id, category_id, occurred_on desc) where category_id is not null;

create table public.transfers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  transaction_id uuid not null unique,
  exchange_rate numeric not null check (exchange_rate > 0),
  rate_source text not null default 'transfer' check (rate_source = 'transfer'),
  rate_observed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (user_id, transaction_id) references public.transactions(user_id, id) on delete cascade
);
create index transfers_user_idx on public.transfers(user_id, transaction_id);

create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  category_id uuid not null,
  category_kind text generated always as ('expense'::text) stored,
  month date not null check (isfinite(month) and extract(day from month) = 1),
  currency text not null check (currency in ('UZS', 'USD', 'EUR')),
  limit_minor bigint not null check (limit_minor between 1 and 100000000000000),
  warning_percent integer not null default 80 check (warning_percent between 1 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, category_id, month, currency),
  foreign key (user_id, category_id, category_kind) references public.categories(user_id, id, kind)
);
create index budgets_period_idx on public.budgets(user_id, month desc);

create table public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 100),
  target_minor bigint not null check (target_minor between 1 and 100000000000000),
  currency text not null check (currency in ('UZS', 'USD', 'EUR')),
  target_date date check (isfinite(target_date)),
  description text check (char_length(description) <= 2000),
  archived_at timestamptz check (isfinite(archived_at)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id)
);

create table public.savings_contributions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  goal_id uuid not null,
  kind text not null check (kind in ('contribution', 'withdrawal')),
  amount_minor bigint not null check (amount_minor between 1 and 100000000000000),
  occurred_on date not null check (isfinite(occurred_on)),
  notes text check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  foreign key (user_id, goal_id) references public.savings_goals(user_id, id) on delete cascade
);
create index savings_contributions_goal_idx on public.savings_contributions(user_id, goal_id, occurred_on desc);

create table public.recurring_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('income', 'expense')),
  account_id uuid not null,
  category_id uuid,
  currency text not null check (currency in ('UZS', 'USD', 'EUR')),
  amount_minor bigint not null check (amount_minor between 1 and 100000000000000),
  description text not null check (char_length(btrim(description)) between 1 and 200),
  notes text check (char_length(notes) <= 2000),
  tags text[] not null default '{}' check (finora_private.valid_tags(tags)),
  cadence text not null check (cadence in ('daily', 'weekly', 'monthly', 'yearly')),
  starts_on date not null check (isfinite(starts_on)),
  next_on date not null check (isfinite(next_on) and next_on >= starts_on),
  paused boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id),
  foreign key (user_id, account_id, currency) references public.accounts(user_id, id, currency),
  foreign key (user_id, category_id, kind) references public.categories(user_id, id, kind)
);
create index recurring_rules_due_idx on public.recurring_rules(next_on, id) where not paused;
create index recurring_rules_account_idx on public.recurring_rules(user_id, account_id);
create index recurring_rules_category_idx on public.recurring_rules(user_id, category_id) where category_id is not null;

create table public.recurring_occurrences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  rule_id uuid not null,
  transaction_id uuid unique,
  occurred_on date not null check (isfinite(occurred_on)),
  created_at timestamptz not null default now(),
  unique (rule_id, occurred_on),
  foreign key (user_id, rule_id) references public.recurring_rules(user_id, id) on delete cascade,
  foreign key (user_id, transaction_id) references public.transactions(user_id, id) on delete set null (transaction_id)
);
create index recurring_occurrences_user_idx on public.recurring_occurrences(user_id, rule_id);

create table public.exchange_rates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  base_currency text not null check (base_currency in ('UZS', 'USD', 'EUR')),
  quote_currency text not null check (quote_currency in ('UZS', 'USD', 'EUR') and quote_currency <> base_currency),
  rate numeric not null check (rate between 0.00000001 and 100000000 and scale(rate) <= 18),
  source text not null default 'manual' check (source = 'manual'),
  observed_at timestamptz not null check (isfinite(observed_at)),
  created_at timestamptz not null default now()
);
create index exchange_rates_pair_idx on public.exchange_rates(user_id, base_currency, quote_currency, observed_at desc, created_at desc);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('budget_threshold', 'budget_exceeded', 'recurring_upcoming', 'goal_completed', 'account_event')),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  read_at timestamptz check (isfinite(read_at)),
  created_at timestamptz not null default now()
);
create index notifications_date_idx on public.notifications(user_id, created_at desc, id desc);
create index notifications_unread_idx on public.notifications(user_id) where read_at is null;

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  entity_type text not null,
  entity_id uuid not null,
  action text not null check (action in ('insert', 'update', 'delete')),
  created_at timestamptz not null default now()
);
create index audit_logs_date_idx on public.audit_logs(user_id, created_at desc, id desc);

alter table public.profiles enable row level security;
revoke all on public.profiles from public, anon, authenticated, service_role;
create policy own_profile on public.profiles for all to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
grant select on public.profiles to authenticated;
grant update (display_name, locale, base_currency, theme, notification_preferences) on public.profiles to authenticated;

do $$
declare
  relation text;
begin
  foreach relation in array array['accounts', 'categories', 'transactions', 'transfers', 'budgets',
    'savings_goals', 'savings_contributions', 'recurring_rules', 'recurring_occurrences',
    'exchange_rates', 'notifications', 'audit_logs'] loop
    execute format('alter table public.%I enable row level security', relation);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', relation);
    execute format('create policy own_rows on public.%I for all to authenticated '
      'using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', relation);
    execute format('grant select on public.%I to authenticated', relation);
  end loop;
end;
$$;

create function finora_private.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function finora_private.set_updated_at() from public, anon, authenticated;
create trigger z_profiles_updated before update on public.profiles
  for each row execute function finora_private.set_updated_at();

create function finora_private.initialize_profile(p_id uuid, p_metadata jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name, locale)
  values (p_id, nullif(left(btrim(coalesce(p_metadata ->> 'display_name', p_metadata ->> 'full_name', '')), 100), ''),
    case when p_metadata ->> 'locale' in ('uz','en','ru') then p_metadata ->> 'locale' else 'uz' end)
  on conflict (id) do nothing;

  if found then
    insert into public.categories (user_id, name, kind, icon, color, default_key) values
      (p_id, 'Salary', 'income', 'briefcase', '#22C55E', 'salary'),
      (p_id, 'Freelance', 'income', 'laptop', '#2DD4BF', 'freelance'),
      (p_id, 'Business', 'income', 'building', '#60A5FA', 'business'),
      (p_id, 'Gifts', 'income', 'gift', '#F472B6', 'gifts'),
      (p_id, 'Other income', 'income', 'ellipsis', '#A78BFA', 'otherIncome'),
      (p_id, 'Food', 'expense', 'utensils', '#FB923C', 'food'),
      (p_id, 'Transportation', 'expense', 'car', '#38BDF8', 'transportation'),
      (p_id, 'Shopping', 'expense', 'shopping-bag', '#F472B6', 'shopping'),
      (p_id, 'Education', 'expense', 'graduation-cap', '#A78BFA', 'education'),
      (p_id, 'Housing', 'expense', 'house', '#818CF8', 'housing'),
      (p_id, 'Utilities', 'expense', 'zap', '#FACC15', 'utilities'),
      (p_id, 'Entertainment', 'expense', 'ticket', '#C084FC', 'entertainment'),
      (p_id, 'Healthcare', 'expense', 'heart-pulse', '#F87171', 'healthcare'),
      (p_id, 'Other expenses', 'expense', 'ellipsis', '#94A3B8', 'otherExpense');
  end if;
end;
$$;
revoke all on function finora_private.initialize_profile(uuid, jsonb) from public, anon, authenticated;

create function finora_private.on_user_created() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform finora_private.initialize_profile(new.id, new.raw_user_meta_data);
  return new;
end;
$$;
revoke all on function finora_private.on_user_created() from public, anon, authenticated;
create trigger finora_user_created after insert on auth.users
  for each row execute function finora_private.on_user_created();

-- Existing Auth identities receive a private workspace when Finora is added to a project.
select finora_private.initialize_profile(id, raw_user_meta_data) from auth.users;
