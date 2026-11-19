import "server-only";
import { readRows, type FinanceClient } from "@/features/finance/data";
import type { Currency } from "@/features/finance/model";
import type { SavingsEntry } from "@/features/plans/data";
import type { LedgerRow } from "@/lib/finance/calculations";
import { dateAfter, type DateRange } from "@/lib/finance/dates";
import type { RateRow } from "@/lib/finance/rates";

type Scope = { account?: string; category?: string; includeTransfers?: boolean };

export function getLedger(
  supabase: FinanceClient,
  userId: string,
  range: DateRange,
  scope: Scope = {},
) {
  return readRows<LedgerRow>((from, to) => {
    let q = supabase
      .from("transactions")
      .select(
        "id,kind,account_id,destination_account_id,category_id,currency,amount_minor,destination_currency,destination_amount_minor,description,occurred_on,fx_snapshot",
      )
      .eq("user_id", userId)
      .gte("occurred_on", range.from)
      .lte("occurred_on", range.to);
    if (!scope.includeTransfers) q = q.neq("kind", "transfer");
    if (scope.account) {
      q = scope.includeTransfers
        ? q.or("account_id.eq." + scope.account + ",destination_account_id.eq." + scope.account)
        : q.eq("account_id", scope.account);
    }
    if (scope.category) q = q.eq("category_id", scope.category);
    return q.order("occurred_on").order("id").range(from, to);
  });
}

export function getRates(supabase: FinanceClient, userId: string, to: string) {
  return readRows<RateRow>((start, end) =>
    supabase
      .from("exchange_rates")
      .select("id,base_currency,quote_currency,rate::text,source,observed_at,created_at")
      .eq("user_id", userId)
      .lte("observed_at", to + "T23:59:59.999999Z")
      .order("observed_at")
      .order("id")
      .range(start, end),
  );
}

export async function getOpening(supabase: FinanceClient, date: string) {
  const rows = await readRows<{ id: string; balance_minor: string }>((from, to) =>
    supabase.rpc("account_balances_before", { p_date: date }).order("id").range(from, to),
  );
  return new Map(rows.map(({ id, balance_minor }) => [id, BigInt(balance_minor)]));
}

type Upcoming = {
  id: string;
  description: string;
  amount_minor: number;
  currency: Currency;
  kind: "income" | "expense";
  next_on: string;
};

export async function getUpcoming(
  supabase: FinanceClient,
  userId: string,
  today: string,
): Promise<Upcoming[]> {
  const { data, error } = await supabase
    .from("recurring_rules")
    .select("id,description,amount_minor,currency,kind,next_on")
    .eq("user_id", userId)
    .eq("paused", false)
    .lte("next_on", dateAfter(today, 30))
    .order("next_on")
    .order("id")
    .limit(5)
    .overrideTypes<Upcoming[], { merge: false }>();
  if (error) throw new Error("Unable to load recurring activity.");
  return data;
}

export function getSavingsEntries(supabase: FinanceClient, userId: string, range: DateRange) {
  return readRows<SavingsEntry>((from, to) =>
    supabase
      .from("savings_contributions")
      .select("id,goal_id,kind,amount_minor,occurred_on,notes")
      .eq("user_id", userId)
      .gte("occurred_on", range.from)
      .lte("occurred_on", range.to)
      .order("occurred_on")
      .order("id")
      .range(from, to),
  );
}
