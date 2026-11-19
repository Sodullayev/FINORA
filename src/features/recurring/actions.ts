"use server";

import { z } from "zod";
import { mutationResult } from "@/features/finance/data";
import { toMinorUnits } from "@/features/finance/format";
import { financeIssue, type FinanceReply } from "@/features/finance/messages";
import { splitTags } from "@/features/finance/validation";
import { getWorkspace } from "@/lib/supabase/server";
import { recurringSchema } from "./model";

export async function saveRule(id: string | null, input: unknown): Promise<FinanceReply> {
  const { supabase, user } = await getWorkspace();
  const checked = recurringSchema.safeParse(input);
  if (!checked.success || (id !== null && !z.uuid().safeParse(id).success)) {
    return {
      ok: false,
      error: checked.success ? "invalid" : financeIssue(checked.error.issues[0].message),
    };
  }
  const { accountId, categoryId, kind, description, amount, cadence, start, notes, tags } =
    checked.data;
  const account = await supabase
    .from("accounts")
    .select("currency")
    .eq("id", accountId)
    .eq("user_id", user.id)
    .is("archived_at", null)
    .maybeSingle();
  if (account.error) return { ok: false, error: "saveError" };
  if (!account.data) return { ok: false, error: "archivedAccount" };
  const amount_minor = toMinorUnits(amount);
  if (amount_minor === null) return { ok: false, error: "invalidAmount" };
  const values = {
    kind,
    account_id: accountId,
    category_id: categoryId || null,
    description,
    cadence,
    currency: account.data.currency,
    amount_minor,
    starts_on: start,
    notes: notes || null,
    tags: splitTags(tags),
  };
  const query = id
    ? supabase.from("recurring_rules").update(values).eq("user_id", user.id).eq("id", id)
    : supabase.from("recurring_rules").insert(values);
  return mutationResult(await query.select("id").maybeSingle());
}

export async function setRulePaused(id: string, value: boolean): Promise<FinanceReply> {
  const { supabase, user } = await getWorkspace();
  if (!z.uuid().safeParse(id).success || typeof value !== "boolean")
    return { ok: false, error: "invalid" };
  return mutationResult(
    await supabase
      .from("recurring_rules")
      .update({ paused: value })
      .eq("user_id", user.id)
      .eq("id", id)
      .select("id")
      .maybeSingle(),
  );
}

export async function deleteRule(id: string): Promise<FinanceReply> {
  const { supabase, user } = await getWorkspace();
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "invalid" };
  return mutationResult(
    await supabase
      .from("recurring_rules")
      .delete()
      .eq("user_id", user.id)
      .eq("id", id)
      .select("id")
      .maybeSingle(),
  );
}
