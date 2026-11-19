import { timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function authenticated(request: Request, secret: string) {
  const authorization = request.headers.get("authorization");
  if (!authorization) return false;
  const expected = Buffer.from("Bearer " + secret);
  const provided = Buffer.from(authorization);
  return provided.length === expected.length && timingSafeEqual(expected, provided);
}

export async function GET(request: Request) {
  const options = { headers: { "Cache-Control": "private, no-store" } };
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 32) {
    return Response.json(
      { error: "Scheduled processing is unavailable." },
      { ...options, status: 503 },
    );
  }
  if (!authenticated(request, secret)) {
    return Response.json({ error: "Unauthorized." }, { ...options, status: 401 });
  }
  const admin = createAdminClient();
  if (!admin)
    return Response.json(
      { error: "Scheduled processing is unavailable." },
      { ...options, status: 503 },
    );

  const result = await admin.rpc("run_finora_automation");
  if (result.error) {
    console.error("FINORA scheduled processing failed", result.error.code);
    return Response.json({ error: "Scheduled processing failed." }, { ...options, status: 500 });
  }
  return Response.json(result.data, options);
}
