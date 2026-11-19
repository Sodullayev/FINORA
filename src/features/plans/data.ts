import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { readRows } from "@/features/finance/data";
import type { Currency } from "@/features/finance/model";

type Client = Awaited<ReturnType<typeof createClient>>;

export type BudgetStatus = {
  id: string;
  category_id: string;
  currency: Currency;
  month: string;
  limit_minor: number;
  warning_percent: number;
  spent_minor: string;
  unconverted_count: number;
  stale_rate_count: number;
};

export type SavingsGoal = {
  id: string;
  name: string;
  currency: Currency;
  target_minor: number;
  description: string | null;
  target_date: string | null;
  archived_at: string | null;
  saved_minor: string;
};

export type SavingsEntry = {
  id: string;
  goal_id: string;
  kind: "contribution" | "withdrawal";
  amount_minor: number;
  occurred_on: string;
  notes: string | null;
};

export function getBudgetStatuses(supabase: Client, userId: string, from: string, to = from) {
  return readRows<BudgetStatus>((offset, end) =>
    supabase
      .from("budget_status")
      .select(
        "id,category_id,currency,month,limit_minor,warning_percent,spent_minor,unconverted_count,stale_rate_count",
      )
      .eq("user_id", userId)
      .gte("month", from)
      .lte("month", to)
      .order("month", { ascending: false })
      .order("id")
      .range(offset, end),
  );
}

export function getSavingsGoals(supabase: Client, userId: string) {
  return readRows<SavingsGoal>((offset, end) =>
    supabase
      .from("savings_goal_balances")
      .select("id,name,currency,target_minor,description,target_date,archived_at,saved_minor")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .order("id")
      .range(offset, end),
  );
}

export async function getSavingsActivity(supabase: Client, userId: string, goal: string) {
  const { data, error } = await supabase
    .from("savings_contributions")
    .select("id,goal_id,kind,amount_minor,occurred_on,notes")
    .eq("user_id", userId)
    .eq("goal_id", goal)
    .order("occurred_on", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(20)
    .overrideTypes<SavingsEntry[], { merge: false }>();
  if (error) throw new Error("Unable to load savings activity.");
  return data;
}
