import { getAccounts, getCategories } from "@/features/finance/data";
import { categoryName } from "@/features/finance/categories";
import type { TransactionRow } from "@/features/finance/model";
import { transactionCsvHeader, transactionCsvLine } from "@/features/finance/transaction-csv";
import { transactionFilters } from "@/features/finance/transaction-filters";
import { transactionQuery } from "@/features/finance/transaction-reader";
import { getOptionalWorkspace } from "@/lib/supabase/server";

function headers(filename: string) {
  return {
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="${filename}.csv"`,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  };
}

export async function GET(request: Request) {
  const workspace = await getOptionalWorkspace();
  if (!workspace)
    return new Response(null, { status: 401, headers: { "Cache-Control": "no-store" } });
  const { supabase, user, locale } = workspace;
  const params = new URL(request.url).searchParams;
  if (params.get("template") === "1") {
    return new Response(transactionCsvHeader(), {
      headers: headers("finora-transactions-template"),
    });
  }
  const filters = transactionFilters(Object.fromEntries(params));
  const [accounts, categories] = await Promise.all([
    getAccounts(supabase, user.id),
    getCategories(supabase, user.id),
  ]);
  const accountNames = new Map(accounts.map((account) => [account.id, account.name]));
  const categoryNames = new Map(
    categories.map((category) => [category.id, categoryName(locale, category)]),
  );
  const encoder = new TextEncoder();
  const size = 500;
  const cutoff = new Date().toISOString();
  const page = (start: number) =>
    transactionQuery(supabase, user.id, filters)
      .lte("created_at", cutoff)
      .range(start, start + size - 1);
  const initial = await page(0);
  if (initial.error)
    return new Response(null, { status: 500, headers: { "Cache-Control": "no-store" } });
  let offset = 0;
  let batch = initial.data as TransactionRow[];
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(transactionCsvHeader()));
    },
    async pull(controller) {
      if (offset > 0) {
        const result = await page(offset);
        if (result.error && result.error.code !== "PGRST103") {
          controller.error(new Error("Unable to complete the export."));
          return;
        }
        batch = (result.data ?? []) as TransactionRow[];
      }
      if (batch.length)
        controller.enqueue(
          encoder.encode(
            batch.map((row) => transactionCsvLine(row, accountNames, categoryNames)).join(""),
          ),
        );
      if (batch.length < size) controller.close();
      offset += size;
    },
  });
  return new Response(stream, { headers: headers("finora-transactions") });
}
