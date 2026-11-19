import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/forms/auth-card";
import { googleSignIn, register, resendSignupConfirmation } from "@/features/auth/actions";
import { asLocale, tr } from "@/i18n/locales";
import { supabaseEnvironment } from "@/lib/supabase/config";
import { getOptionalWorkspace } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: tr(asLocale(await getLocale()), "Create account", "Hisob yaratish", "Создать аккаунт"),
  };
}

export default async function RegisterPage() {
  const [locale, workspace] = await Promise.all([getLocale(), getOptionalWorkspace()]);
  if (workspace) redirect("/dashboard");
  return (
    <main id="main-content">
      <AuthCard
        mode="register"
        action={register}
        resendAction={resendSignupConfirmation}
        locale={asLocale(locale)}
        configured={Boolean(supabaseEnvironment())}
        googleAction={process.env.ENABLE_GOOGLE_OAUTH === "true" ? googleSignIn : undefined}
      />
    </main>
  );
}
