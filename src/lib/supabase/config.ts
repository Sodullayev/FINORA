import "server-only";

import type { CookieOptionsWithName } from "@supabase/ssr";

export const sessionCookie = "finora-session";
export const recoveryCookie = "finora-recovery";

export function supabaseEnvironment() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  return url && key ? { url, key } : null;
}

export function getSiteOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (configured) {
    const url = new URL(configured);
    const loopback = ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
    if (
      (process.env.VERCEL === "1" && loopback) ||
      (url.protocol !== "https:" && !(url.protocol === "http:" && loopback))
    ) {
      throw new Error("NEXT_PUBLIC_SITE_URL must use HTTPS.");
    }
    return url.origin;
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return new URL("https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL).origin;
  }
  if (process.env.VERCEL === "1") throw new Error("Configure NEXT_PUBLIC_SITE_URL for Vercel.");
  return "http://localhost:3000";
}

export const secureCookieOptions = () => ({
  httpOnly: true,
  secure: getSiteOrigin().startsWith("https:"),
  path: "/",
  sameSite: "lax" as const,
});

export const sessionCookieOptions = (): CookieOptionsWithName => ({
  name: sessionCookie,
  ...secureCookieOptions(),
});
