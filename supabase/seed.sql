-- Local only. Create a demo identity through Supabase Auth, then set finora.seed_user_id
-- to that local identity's UUID before executing this file for sample ledger data.
do $$
declare
  demo_user uuid := nullif(current_setting('finora.seed_user_id', true), '')::uuid;
  demo_cash uuid;
  demo_food uuid;
begin
  if demo_user is null then
    return;
  end if;
  if not exists (select 1 from public.profiles where id = demo_user) then
    raise exception 'The selected local demo identity has no FINORA profile';
  end if;
  if exists (select 1 from public.accounts where user_id = demo_user and name = 'Demo cash') then
    return;
  end if;
  insert into public.accounts (user_id, name, kind, currency, opening_balance_minor)
  values (demo_user, 'Demo cash', 'cash', 'UZS', 250000000)
  returning id into demo_cash;
  select id into demo_food from public.categories where user_id = demo_user and default_key = 'food';
  insert into public.transactions (user_id, kind, account_id, category_id, currency, amount_minor, description, occurred_on)
  values (demo_user, 'expense', demo_cash, demo_food, 'UZS', 15000000, 'Sample groceries', current_date);
end;
$$;
