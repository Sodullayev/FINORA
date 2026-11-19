"use server";

import { z } from "zod";
import { getWorkspace } from "@/lib/supabase/server";
import { mutationResult } from "./data";
import { toMinorUnits } from "./format";
import { financeIssue, type FinanceReply } from "./messages";
import { transactionPayload } from "./transaction-payload";
import { accountSchema, categorySchema, transactionSchema } from "./validation";

const recordId = z.uuid();

export async function saveAccount(id: string | null, input: unknown): Promise<FinanceReply> {
  const { supabase, user } = await getWorkspace();
  const checked = accountSchema.safeParse(input);
  if (!checked.success || (id !== null && !recordId.safeParse(id).success)) {
    return {
      ok: false,
      error: checked.success ? "invalid" : financeIssue(checked.error.issues[0].message),
    };
  }
  const openingBalance = toMinorUnits(checked.data.openingBalance);
  if (openingBalance === null) return { ok: false, error: "invalidAmount" };
  const { name, kind, currency } = checked.data;
  const values = { name, kind, currency, opening_balance_minor: openingBalance };
  const query = id
    ? supabase
        .from("accounts")
        .update(values)
        .eq("id", id)
        .eq("user_id", user.id)
        .is("archived_at", null)
    : supabase.from("accounts").insert(values);
  return mutationResult(await query.select("id").maybeSingle());
}

export async function archiveAccount(id: string): Promise<FinanceReply> {
  const { supabase, user } = await getWorkspace();
  if (!recordId.safeParse(id).success) return { ok: false, error: "invalid" };
  return mutationResult(
    await supabase
      .from("accounts")
      .update({ archived_at: new Date().toISOString() })
      .eq("id", id)
      .eq("user_id", user.id)
      .is("archived_at", null)
      .select("id")
      .maybeSingle(),
  );
}

export async function saveCategory(id: string | null, input: unknown): Promise<FinanceReply> {
  const { supabase, user } = await getWorkspace();
  const checked = categorySchema.safeParse(input);
  if (!checked.success || (id !== null && !recordId.safeParse(id).success))
    return { ok: false, error: "invalid" };
  const query = id
    ? supabase
        .from("categories")
        .update(checked.data)
        .eq("id", id)
        .eq("user_id", user.id)
        .is("archived_at", null)
    : supabase.from("categories").insert(checked.data);
  return mutationResult(await query.select("id").maybeSingle());
}

export async function archiveCategory(id: string): Promise<FinanceReply> {
  const { supabase, user } = await getWorkspace();
  if (!recordId.safeParse(id).success) return { ok: false, error: "invalid" };
  return mutationResult(
    await supabase
      .from("categories")
      .update({ archived_at: new Date().toISOString() })
      .eq("id", id)
      .eq("user_id", user.id)
      .is("archived_at", null)
      .select("id")
      .maybeSingle(),
  );
}

export async function saveTransaction(id: string | null, input: unknown): Promise<FinanceReply> {
  const { supabase, user } = await getWorkspace();
  const checked = transactionSchema.safeParse(input);
  if (!checked.success || (id !== null && !recordId.safeParse(id).success)) {
    return {
      ok: false,
      error: checked.success ? "invalid" : financeIssue(checked.error.issues[0].message),
    };
  }
  const { kind, accountId, destinationId } = checked.data;
  const transfer = kind === "transfer";
  const accounts = await supabase
    .from("accounts")
    .select("id,currency")
    .eq("user_id", user.id)
    .in("id", transfer ? [accountId, destinationId] : [accountId]);
  if (accounts.error) return { ok: false, error: "saveError" };
  const source = accounts.data.find((account) => account.id === accountId);
  const destination = transfer
    ? accounts.data.find((account) => account.id === destinationId)
    : undefined;
  if (!source || (transfer && !destination)) return { ok: false, error: "dbReference" };
  const values = transactionPayload(checked.data, source, destination);
  if (!values) return { ok: false, error: "invalidTransfer" };
  const query = id
    ? supabase.from("transactions").update(values).eq("id", id).eq("user_id", user.id)
    : supabase.from("transactions").insert(values);
  return mutationResult(await query.select("id").maybeSingle());
}

export async function deleteTransaction(id: string): Promise<FinanceReply> {
  const { supabase, user } = await getWorkspace();
  if (!recordId.safeParse(id).success) return { ok: false, error: "invalid" };
  return mutationResult(
    await supabase
      .from("transactions")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id)
      .select("id")
      .maybeSingle(),
  );
}
