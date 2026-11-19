import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { z } from "zod";
import { timezone } from "@/i18n/locales";
import { supabaseEnvironment, sessionCookieOptions } from "./config";

const profileSchema = z.object({
  id: z.uuid(),
  display_name: z.string().nullable(),
  locale: z.enum(["uz", "en", "ru"]),
  base_currency: z.enum(["UZS", "USD", "EUR"]),
  theme: z.enum(["dark", "light", "system"]),
  notification_preferences: z.object({
    budgets: z.boolean(),
    recurring: z.boolean(),
    goals: z.boolean(),
    account: z.boolean(),
  }),
});
export type Profile = z.infer<typeof profileSchema>;

export async function createClient() {
  const config = supabaseEnvironment();
  if (!config) throw new Error("Supabase configuration is missing.");
  const store = await cookies();
  return createServerClient(config.url, config.key, {
    cookieOptions: sessionCookieOptions(),
    cookies: {
      getAll: () => store.getAll(),
      setAll: (updates) => {
        try {
          for (const { name, value, options } of updates) store.set(name, value, options);
        } catch {
          // Server Components are read-only. The request proxy applies refreshed cookies.
        }
      },
    },
  });
}

export const getOptionalWorkspace = cache(async () => {
  if (!supabaseEnvironment()) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims.sub) return null;

  const user = { id: data.claims.sub, email: data.claims.email };
  const result = await supabase.from("profiles").select("*").eq("id", user.id).single();
  if (result.error) throw new Error("Unable to load your profile.");
  const profile = profileSchema.parse(result.data);
  return { supabase, user, profile, locale: profile.locale, timezone };
});

export async function getWorkspace() {
  const workspace = await getOptionalWorkspace();
  if (!workspace) redirect("/login");
  return workspace;
}
