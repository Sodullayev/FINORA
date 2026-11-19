import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { confirmEmailLink } from "@/features/auth/actions";
import { tokenHashSchema } from "@/features/auth/validation";
import { asLocale, tr } from "@/i18n/locales";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: tr(
      asLocale(await getLocale()),
      "Verify email",
      "Pochtani tasdiqlash",
      "Подтверждение email",
    ),
  };
}

export default async function ConfirmPage({
  searchParams,
}: {
  searchParams: Promise<{ token_hash?: string; type?: string }>;
}) {
  const [{ token_hash, type }, localeValue] = await Promise.all([searchParams, getLocale()]);
  const token = tokenHashSchema.safeParse(token_hash);
  if (!token.success || (type !== "email" && type !== "recovery"))
    redirect("/login?status=invalid-link");
  const locale = asLocale(localeValue);
  const title =
    type === "recovery"
      ? tr(
          locale,
          "Continue to password reset",
          "Parolni tiklashga o‘tish",
          "Перейти к сбросу пароля",
        )
      : tr(locale, "Verify email", "Pochtani tasdiqlash", "Подтвердить email");
  return (
    <main id="main-content" className="standalone-state">
      <div className="panel max-w-md">
        <h1>{title}</h1>
        <form action={confirmEmailLink}>
          <input name="token" type="hidden" value={token.data} />
          <input name="type" type="hidden" value={type} />
          <Button type="submit">{title}</Button>
        </form>
      </div>
    </main>
  );
}
