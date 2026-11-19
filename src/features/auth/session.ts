import "server-only";

import { cookies } from "next/headers";
import { readTheme, themeCookie } from "@/features/settings/theme";
import { writeThemeCookie } from "@/features/settings/theme-cookie";
import { writeLocaleCookie } from "@/i18n/cookies";
import { recoveryCookie, secureCookieOptions, sessionCookie } from "@/lib/supabase/config";
import {
  issueRecoveryProof,
  recoveryLifetimeSeconds,
  verifyRecoveryProof,
} from "@/lib/security/recovery-proof";
import type { createClient } from "@/lib/supabase/server";

export async function persistProfileLocale(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
) {
  const { data } = await supabase
    .from("profiles")
    .select("locale,theme")
    .eq("id", userId)
    .maybeSingle();
  if (typeof data?.locale === "string") await writeLocaleCookie(data.locale);
  const theme = readTheme(data?.theme);
  if (theme && !(await cookies()).has(themeCookie)) await writeThemeCookie(theme);
}

async function recoveryIdentity(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  jwt?: string,
) {
  const { data } = await supabase.auth.getClaims(jwt);
  if (data?.claims.sub !== userId || !data.claims.session_id) return null;
  return { userId, sessionId: data.claims.session_id };
}

export async function markRecovery(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  jwt: string,
) {
  const secret = process.env.SUPABASE_SECRET_KEY;
  const identity = await recoveryIdentity(supabase, userId, jwt);
  if (!secret || !identity) return false;
  const proof = issueRecoveryProof(identity, secret, Math.floor(Date.now() / 1000));
  (await cookies()).set(recoveryCookie, proof, {
    ...secureCookieOptions(),
    maxAge: recoveryLifetimeSeconds,
  });
  return true;
}

export async function canResetPassword(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
) {
  const secret = process.env.SUPABASE_SECRET_KEY;
  const proof = (await cookies()).get(recoveryCookie)?.value;
  if (!secret || !proof) return false;
  const identity = await recoveryIdentity(supabase, userId);
  return Boolean(
    identity && verifyRecoveryProof(proof, identity, secret, Math.floor(Date.now() / 1000)),
  );
}

export async function clearRecovery() {
  (await cookies()).delete(recoveryCookie);
}

export async function clearSessionCookies() {
  const store = await cookies();
  for (const { name } of store.getAll()) {
    if (
      name === sessionCookie ||
      name.startsWith(sessionCookie + ".") ||
      name === sessionCookie + "-code-verifier" ||
      name === recoveryCookie
    ) {
      store.set(name, "", { ...secureCookieOptions(), maxAge: 0 });
    }
  }
}
