import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getSiteOrigin, supabaseEnvironment } from "@/lib/supabase/config";
import { clearRecovery, persistProfileLocale } from "@/features/auth/session";

export async function GET(request: NextRequest) {
  const origin = getSiteOrigin();
  const code = request.nextUrl.searchParams.get("code");
  if (code && code.length <= 1024 && supabaseEnvironment()) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.user) {
      await clearRecovery();
      await persistProfileLocale(supabase, data.user.id);
      return NextResponse.redirect(origin + "/dashboard", 303);
    }
  }
  return NextResponse.redirect(origin + "/login?status=oauth-failed", 303);
}
