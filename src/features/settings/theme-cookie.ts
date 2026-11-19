import "server-only";

import { cookies } from "next/headers";
import { secureCookieOptions } from "@/lib/supabase/config";
import { themeCookie, type ThemePreference } from "./theme";

export async function writeThemeCookie(theme: ThemePreference) {
  (await cookies()).set(themeCookie, theme, {
    ...secureCookieOptions(),
    maxAge: 60 * 60 * 24 * 365,
  });
}
