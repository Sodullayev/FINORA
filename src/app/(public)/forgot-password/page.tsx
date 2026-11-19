import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { AuthCard } from "@/components/forms/auth-card";
import { requestPasswordReset } from "@/features/auth/actions";
import { asLocale, tr } from "@/i18n/locales";
import { supabaseEnvironment } from "@/lib/supabase/config";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: tr(
      asLocale(await getLocale()),
      "Forgot password",
      "Parolni tiklash",
      "Восстановление пароля",
    ),
  };
}

export default async function ForgotPasswordPage() {
  const locale = asLocale(await getLocale());
  return (
    <main id="main-content">
      <AuthCard
        mode="forgot"
        action={requestPasswordReset}
        locale={locale}
        configured={Boolean(supabaseEnvironment())}
      />
    </main>
  );
}
