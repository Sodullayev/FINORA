import { expect } from "@playwright/test";
import { supabaseTestUser } from "./auth-support";

export function dateInUzbekistan() {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Samarkand",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export async function reportingFixture(user: { email: string; password: string }) {
  const supabase = supabaseTestUser();
  const { error } = await supabase.auth.signInWithPassword(user);
  expect(error).toBeNull();
  const date = dateInUzbekistan();
  const month = date.slice(0, 7);
  const [account, category] = await Promise.all([
    supabase
      .from("accounts")
      .insert({
        name: "Main wallet",
        kind: "cash",
        currency: "UZS",
        opening_balance_minor: 100_000_000,
      })
      .select("id")
      .single(),
    supabase.from("categories").select("id").eq("default_key", "food").single(),
  ]);
  if (!account.data || !category.data)
    throw new Error("Couldn’t create the local reporting fixture.");
  const common = { account_id: account.data.id, currency: "UZS", occurred_on: date };
  const [transactions, budget] = await Promise.all([
    supabase
      .from("transactions")
      .insert([
        { ...common, kind: "income", description: "Client invoice", amount_minor: 45_000_000 },
        {
          ...common,
          kind: "expense",
          description: "Food market",
          amount_minor: 35_000_000,
          category_id: category.data.id,
        },
      ])
      .select("id,description"),
    supabase.from("budgets").insert({
      category_id: category.data.id,
      month: month + "-01",
      currency: "UZS",
      limit_minor: 50_000_000,
      warning_percent: 65,
    }),
  ]);
  expect(transactions.error).toBeNull();
  expect(budget.error).toBeNull();
  const incomeId = transactions.data?.find((row) => row.description === "Client invoice")?.id;
  if (!incomeId) throw new Error("Couldn’t read the local income fixture.");
  return {
    supabase,
    date,
    month,
    incomeId,
    accountId: account.data.id,
    categoryId: category.data.id,
  };
}
