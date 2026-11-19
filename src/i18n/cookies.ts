import "server-only";

import { cookies } from "next/headers";
import { secureCookieOptions } from "@/lib/supabase/config";
import { asLocale, localeCookie } from "./locales";

export async function writeLocaleCookie(language: string) {
  (await cookies()).set(localeCookie, asLocale(language), {
    ...secureCookieOptions(),
    maxAge: 60 * 60 * 24 * 365,
  });
}
