import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/forms/auth-card";
import { resetPassword } from "@/features/auth/actions";
import { canResetPassword } from "@/features/auth/session";
import { asLocale, tr } from "@/i18n/locales";
import { getOptionalWorkspace } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: tr(asLocale(await getLocale()), "Reset password", "Parolni yangilash", "Сброс пароля"),
  };
}

export default async function ResetPasswordPage() {
  const workspace = await getOptionalWorkspace();
  if (!workspace || !(await canResetPassword(workspace.supabase, workspace.user.id)))
    redirect("/forgot-password");
  return (
    <main id="main-content">
      <AuthCard mode="reset" action={resetPassword} locale={workspace.locale} />
    </main>
  );
}
