"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { FinanceReply } from "@/features/finance/messages";
import { getWorkspace } from "@/lib/supabase/server";

export async function markNotificationRead(id?: string): Promise<FinanceReply> {
  if (id !== undefined && !z.uuid().safeParse(id).success) return { ok: false, error: "invalid" };
  const { supabase, user } = await getWorkspace();
  let mutation = supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", user.id)
    .is("read_at", null);
  if (id) mutation = mutation.eq("id", id);
  const { error } = await mutation;
  if (error) return { ok: false, error: "saveError" };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteNotification(id: string): Promise<FinanceReply> {
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "invalid" };
  const { supabase, user } = await getWorkspace();
  const { error } = await supabase
    .from("notifications")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) return { ok: false, error: "saveError" };
  revalidatePath("/", "layout");
  return { ok: true };
}
