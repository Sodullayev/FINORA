import { randomBytes } from "node:crypto";
import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { sessionCookie, sessionCookieOptions, supabaseEnvironment } from "./lib/supabase/config";

export async function proxy(request: NextRequest) {
  const nonce = randomBytes(16).toString("base64");
  const dev = process.env.NODE_ENV === "development";
  const policy = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");

  function nextResponse() {
    const headers = new Headers(request.headers);
    headers.set("x-nonce", nonce);
    headers.set("Content-Security-Policy", policy);
    const result = NextResponse.next({ request: { headers } });
    result.headers.set("Content-Security-Policy", policy);
    result.headers.set("Cache-Control", "private, no-store");
    return result;
  }

  let response = nextResponse();
  const environment = supabaseEnvironment();
  const hasSession = request.cookies
    .getAll()
    .some(({ name }) => name === sessionCookie || name.startsWith(sessionCookie + "."));
  if (!environment || !hasSession) return response;

  const supabase = createServerClient(environment.url, environment.key, {
    cookieOptions: sessionCookieOptions(),
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (updates, headers) => {
        for (const { name, value } of updates) request.cookies.set(name, value);
        const next = nextResponse();
        for (const cookie of response.cookies.getAll()) next.cookies.set(cookie);
        for (const { name, value, options } of updates) next.cookies.set(name, value, options);
        for (const [key, value] of Object.entries(headers)) next.headers.set(key, value);
        response = next;
      },
    },
  });
  await supabase.auth.getClaims();
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|icon$|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|woff2)$).*)",
  ],
};
