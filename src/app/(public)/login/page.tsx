import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { AuthCard } from "@/components/forms/auth-card";
import { googleSignIn, signIn } from "@/features/auth/actions";
import { asLocale, tr } from "@/i18n/locales";
import { supabaseEnvironment } from "@/lib/supabase/config";
import { getOptionalWorkspace } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export async function generateMetadata(): Promise<Metadata> {
  return { title: tr(asLocale(await getLocale()), "Sign in", "Kirish", "Вход") };
}
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const [{ status }, localeValue, workspace] = await Promise.all([
    searchParams,
    getLocale(),
    getOptionalWorkspace(),
  ]);
  if (workspace && !status) redirect("/dashboard");
  const locale = asLocale(localeValue);
  const error =
    status === "invalid-link"
      ? tr(
          locale,
          "This link is invalid or has expired.",
          "Havola yaroqsiz yoki muddati o‘tgan.",
          "Эта ссылка недействительна или устарела.",
        )
      : status === "oauth-failed"
        ? tr(
            locale,
            "Couldn’t sign in with Google. Try again.",
            "Google orqali kirib bo‘lmadi. Qayta urining.",
            "Не удалось войти через Google. Попробуйте ещё раз.",
          )
        : undefined;
  const notice =
    status === "changed"
      ? tr(
          locale,
          "Your password changed. Sign in with the new password.",
          "Parol yangilandi. Yangi parol bilan kiring.",
          "Пароль изменён. Войдите с новым паролем.",
        )
      : status === "deleted"
        ? tr(locale, "Your account was deleted.", "Hisobingiz o‘chirildi.", "Ваш аккаунт удалён.")
        : undefined;
  return (
    <main id="main-content">
      <AuthCard
        mode="login"
        action={signIn}
        locale={locale}
        configured={Boolean(supabaseEnvironment())}
        googleAction={process.env.ENABLE_GOOGLE_OAUTH === "true" ? googleSignIn : undefined}
        initialError={error}
        initialNotice={notice}
      />
    </main>
  );
}
