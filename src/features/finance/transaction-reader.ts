import "server-only";

import type { FinanceClient } from "./data";
import type { TransactionRow } from "./model";
import { transactionPageSize, type TransactionFilters } from "./transaction-filters";

export const transactionFields =
  "id,description,kind,account_id,destination_account_id,category_id,currency,amount_minor,destination_currency,destination_amount_minor,occurred_on,notes,tags";

export function transactionQuery(
  supabase: FinanceClient,
  userId: string,
  filters: TransactionFilters,
  count = false,
) {
  let query = supabase
    .from("transactions")
    .select(transactionFields, count ? { count: "exact" } : undefined)
    .eq("user_id", userId);
  if (filters.q) {
    const literal = filters.q.replace(/[\\%_]/g, (character) => "\\" + character);
    query = query.ilike("description", "%" + literal + "%");
  }
  if (filters.kind) query = query.eq("kind", filters.kind);
  if (filters.category) query = query.eq("category_id", filters.category);
  if (filters.account) {
    query = query.or(
      "account_id.eq." + filters.account + ",destination_account_id.eq." + filters.account,
    );
  }
  if (filters.from) query = query.gte("occurred_on", filters.from);
  if (filters.to) query = query.lte("occurred_on", filters.to);
  if (filters.sort === "amount_minor") query = query.order("currency", { ascending: true });
  return query.order(filters.sort, { ascending: filters.dir === "asc" }).order("id");
}

export async function transactionPage(
  supabase: FinanceClient,
  userId: string,
  filters: TransactionFilters,
) {
  const start = (filters.page - 1) * transactionPageSize;
  const result = await transactionQuery(supabase, userId, filters, true).range(
    start,
    start + transactionPageSize - 1,
  );
  if (result.error?.code === "PGRST103" && filters.page > 1) return null;
  if (result.error) throw new Error("Unable to read transaction records.");
  if (!result.data.length && filters.page > 1) return null;
  return { total: result.count ?? 0, rows: result.data as TransactionRow[] };
}
