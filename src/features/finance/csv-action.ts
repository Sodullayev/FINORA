"use server";

import { revalidatePath } from "next/cache";
import { getWorkspace } from "@/lib/supabase/server";
import { getAccounts, getCategories } from "./data";
import {
  csvByteLimit,
  CsvInputError,
  exportedTransactionIds,
  parseTransactionCsv,
  prepareCsvTransactions,
} from "./transaction-csv";

export type CsvImportState =
  | { status: "idle" }
  | { status: "success"; added: number; skipped: number }
  | { status: "error"; reason: CsvInputError["kind"] | "file" | "save"; row?: number };

export async function importTransactionsCsv(
  _previous: CsvImportState,
  form: FormData,
): Promise<CsvImportState> {
  const { supabase, user, locale } = await getWorkspace();
  const file = form.get("csv");
  if (
    !(file instanceof File) ||
    file.size < 1 ||
    file.size > csvByteLimit ||
    !file.name.toLowerCase().endsWith(".csv")
  ) {
    return { status: "error", reason: "file" };
  }
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
  } catch {
    return { status: "error", reason: "format" };
  }
  try {
    const rows = parseTransactionCsv(text);
    const ids = exportedTransactionIds(rows);
    const existingIds = new Set<string>();
    const [accounts, categories] = await Promise.all([
      getAccounts(supabase, user.id),
      getCategories(supabase, user.id),
    ]);
    for (let offset = 0; offset < ids.length; offset += 100) {
      const result = await supabase
        .from("transactions")
        .select("id")
        .eq("user_id", user.id)
        .in("id", ids.slice(offset, offset + 100));
      if (result.error) return { status: "error", reason: "save" };
      for (const { id } of result.data) existingIds.add(id);
    }
    const payload = prepareCsvTransactions(rows, accounts, categories, locale, existingIds);
    const unique = [...new Map(payload.map((item) => [item.import_key, item])).values()];
    if (!unique.length) return { status: "success", added: 0, skipped: rows.length };
    const result = await supabase
      .from("transactions")
      .upsert(unique, { onConflict: "user_id,import_key", ignoreDuplicates: true })
      .select("id");
    if (result.error) return { status: "error", reason: "save" };
    const added = result.data.length;
    if (added) revalidatePath("/", "layout");
    return { status: "success", added, skipped: rows.length - added };
  } catch (error) {
    return error instanceof CsvInputError
      ? { status: "error", reason: error.kind, row: error.rowNumber }
      : { status: "error", reason: "save" };
  }
}
