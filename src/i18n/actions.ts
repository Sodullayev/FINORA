"use server";

import { z } from "zod";
import { writeLocaleCookie } from "./cookies";
import { locales } from "./locales";
import { getOptionalWorkspace } from "@/lib/supabase/server";

export async function changeLanguage(language: string) {
  const locale = z.enum(locales).parse(language);
  const workspace = await getOptionalWorkspace();
  if (workspace && locale !== workspace.profile.locale) {
    const { error } = await workspace.supabase
      .from("profiles")
      .update({ locale })
      .eq("id", workspace.user.id);
    if (error) throw new Error("Unable to save your language.");
  }
  await writeLocaleCookie(locale);
}
