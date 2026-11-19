"use server";

import { z } from "zod";
import { getWorkspace } from "@/lib/supabase/server";
import { mutationResult } from "@/features/finance/data";
import type { FinanceReply } from "@/features/finance/messages";
import { localDate, toMinorUnits } from "@/features/finance/format";
import { budgetSchema, goalSchema, savingsEntrySchema } from "./schema";

const idSchema = z.uuid();

export async function saveBudget(id: string | null, values: unknown): Promise<FinanceReply> {
  const { supabase, user } = await getWorkspace();
  const parsed = budgetSchema.safeParse(values);
  if (!parsed.success || (id !== null && !idSchema.safeParse(id).success)) {
    return { ok: false, error: "invalid" };
  }
  const data = {
    category_id: parsed.data.category_id,
    currency: parsed.data.currency,
    month: parsed.data.month + "-01",
    limit_minor: toMinorUnits(parsed.data.amount),
    warning_percent: Number(parsed.data.warning_percent),
  };
  const result = id
    ? await supabase
        .from("budgets")
        .update(data)
        .eq("id", id)
        .eq("user_id", user.id)
        .select("id")
        .maybeSingle()
    : await supabase.from("budgets").insert(data).select("id").single();
  return mutationResult(result);
}

export async function deleteBudget(id: string): Promise<FinanceReply> {
  const { supabase, user } = await getWorkspace();
  if (!idSchema.safeParse(id).success) return { ok: false, error: "invalid" };
  const result = await supabase
    .from("budgets")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id")
    .maybeSingle();
  return mutationResult(result);
}

export async function saveGoal(id: string | null, values: unknown): Promise<FinanceReply> {
  const { supabase, user } = await getWorkspace();
  const parsed = goalSchema.safeParse(values);
  if (!parsed.success || (id !== null && !idSchema.safeParse(id).success)) {
    return { ok: false, error: "invalid" };
  }
  const data = {
    name: parsed.data.name,
    currency: parsed.data.currency,
    target_minor: toMinorUnits(parsed.data.amount),
    target_date: parsed.data.target_date || null,
    description: parsed.data.description || null,
  };
  const result = id
    ? await supabase
        .from("savings_goals")
        .update(data)
        .eq("id", id)
        .eq("user_id", user.id)
        .select("id")
        .maybeSingle()
    : await supabase.from("savings_goals").insert(data).select("id").single();
  return mutationResult(result);
}

export async function archiveGoal(id: string, archive: boolean): Promise<FinanceReply> {
  const { supabase, user } = await getWorkspace();
  if (!idSchema.safeParse(id).success || typeof archive !== "boolean") {
    return { ok: false, error: "invalid" };
  }
  const result = await supabase
    .from("savings_goals")
    .update({ archived_at: archive ? new Date().toISOString() : null })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id")
    .maybeSingle();
  return mutationResult(result);
}

export async function recordSavings(
  goalId: string,
  kind: "contribution" | "withdrawal",
  values: unknown,
): Promise<FinanceReply> {
  const { supabase, timezone } = await getWorkspace();
  const parsed = savingsEntrySchema.safeParse(values);
  if (
    !parsed.success ||
    !idSchema.safeParse(goalId).success ||
    (kind !== "contribution" && kind !== "withdrawal") ||
    parsed.data.occurred_on > localDate(timezone)
  ) {
    return { ok: false, error: "invalid" };
  }
  const result = await supabase
    .from("savings_contributions")
    .insert({
      goal_id: goalId,
      kind,
      amount_minor: toMinorUnits(parsed.data.amount),
      occurred_on: parsed.data.occurred_on,
      notes: parsed.data.notes || null,
    })
    .select("id")
    .single();
  return mutationResult(result);
}
