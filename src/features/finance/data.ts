import "server-only";

import { revalidatePath } from "next/cache";
import type { PostgrestError } from "@supabase/supabase-js";
import type { createClient } from "@/lib/supabase/server";
import type { FinanceLabel, FinanceReply } from "./messages";
import type { Account, AccountBalance, Category } from "./model";

export type FinanceClient = Awaited<ReturnType<typeof createClient>>;
type ErrorDetails = Pick<PostgrestError, "code" | "message">;
type QueryResult = { data: unknown; error: ErrorDetails | null };

const dbErrors: Record<string, FinanceLabel> = {
  "23505": "duplicate",
  "23503": "dbReference",
  "23514": "invalid",
  "22007": "invalid",
  archived_account: "archivedAccount",
  archived_category: "archivedCategory",
  archived_goal: "archivedGoal",
  invalid_category_type: "invalidCategory",
  invalid_transfer: "invalidTransfer",
  immutable_currency: "immutableCurrency",
  insufficient_savings: "insufficientSavings",
  invalid_recurring_schedule: "invalidSchedule",
};

export function mutationResult(result: QueryResult): FinanceReply {
  if (result.error)
    return {
      ok: false,
      error: dbErrors[result.error.message] ?? dbErrors[result.error.code] ?? "saveError",
    };
  if (!result.data || (Array.isArray(result.data) && !result.data.length))
    return { ok: false, error: "notFound" };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function readRows<T>(
  makeQuery: (
    start: number,
    end: number,
  ) => PromiseLike<{ data: unknown[] | null; error: ErrorDetails | null }>,
): Promise<T[]> {
  const size = 500;
  const collected: T[] = [];
  for (let start = 0; ; start += size) {
    const { data, error } = await makeQuery(start, start + size - 1);
    if (error) throw new Error("Unable to read financial records.");
    const batch = (data ?? []) as T[];
    collected.push(...batch);
    if (batch.length < size) return collected;
  }
}

const accountFields = "id,name,kind,currency,opening_balance_minor,archived_at";

export function getAccounts(supabase: FinanceClient, userId: string) {
  return readRows<Account>((from, to) =>
    supabase
      .from("accounts")
      .select(accountFields)
      .eq("user_id", userId)
      .order("name")
      .order("id")
      .range(from, to),
  );
}

export function getAccountBalances(supabase: FinanceClient, userId: string) {
  return readRows<AccountBalance>((from, to) =>
    supabase
      .from("account_balances")
      .select(accountFields + ",balance_minor")
      .eq("user_id", userId)
      .order("name")
      .order("id")
      .range(from, to),
  );
}

export function getCategories(supabase: FinanceClient, userId: string) {
  return readRows<Category>((from, to) =>
    supabase
      .from("categories")
      .select("id,name,kind,icon,color,default_key,archived_at")
      .eq("user_id", userId)
      .order("name")
      .order("id")
      .range(from, to),
  );
}
