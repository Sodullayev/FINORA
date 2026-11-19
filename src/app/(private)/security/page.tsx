import type { Metadata } from "next";
import Link from "next/link";
import { getLocale } from "next-intl/server";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { SettingsForm } from "@/components/forms/settings-form";
import { changePassword, deleteAccount } from "@/features/auth/account-actions";
import { asLocale, tr, type Locale } from "@/i18n/locales";
import { getWorkspace } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: tr(asLocale(await getLocale()), "Security", "Xavfsizlik", "Безопасность") };
}

function CurrentPassword({ locale, id }: { locale: Locale; id: string }) {
  return (
    <div>
      <label className="field-label" htmlFor={id}>
        {tr(locale, "Current password", "Joriy parol", "Текущий пароль")}
      </label>
      <input
        className="field"
        type="password"
        name="current-password"
        id={id}
        autoComplete="current-password"
        maxLength={72}
        required
      />
    </div>
  );
}

export default async function SecurityPage() {
  const { supabase, locale } = await getWorkspace();
  const { data } = await supabase.auth.getUser();
  const passwordAccount = Boolean(
    data.user?.identities?.some((identity) => identity.provider === "email"),
  );
  return (
    <>
      <PageHeader
        title={tr(locale, "Security", "Xavfsizlik", "Безопасность")}
        description={tr(
          locale,
          "Manage your sign-in credentials and account.",
          "Kirish ma’lumotlari va hisobingizni boshqaring.",
          "Управляйте данными для входа и аккаунтом.",
        )}
      />
      <div className="grid max-w-xl gap-5">
        <Card>
          <CardHeader>
            <CardTitle>{tr(locale, "Password", "Parol", "Пароль")}</CardTitle>
          </CardHeader>
          {passwordAccount ? (
            <SettingsForm
              action={changePassword}
              label={tr(locale, "Change password", "Parolni almashtirish", "Сменить пароль")}
            >
              <CurrentPassword locale={locale} id="change-current-password" />
              <div>
                <label className="field-label" htmlFor="new-password">
                  {tr(locale, "New password", "Yangi parol", "Новый пароль")}
                </label>
                <input
                  className="field"
                  type="password"
                  name="password"
                  id="new-password"
                  autoComplete="new-password"
                  minLength={12}
                  maxLength={72}
                  required
                />
              </div>
              <div>
                <label className="field-label" htmlFor="confirm-password">
                  {tr(
                    locale,
                    "Confirm new password",
                    "Yangi parolni tasdiqlang",
                    "Подтвердите новый пароль",
                  )}
                </label>
                <input
                  className="field"
                  type="password"
                  name="confirm"
                  id="confirm-password"
                  autoComplete="new-password"
                  minLength={12}
                  maxLength={72}
                  required
                />
              </div>
            </SettingsForm>
          ) : (
            <p className="muted text-sm">
              {tr(
                locale,
                "Your sign-in provider manages your credentials.",
                "Kirish ma’lumotlaringizni provayderingiz boshqaradi.",
                "Ваш сервис для входа управляет этими данными.",
              )}
            </p>
          )}
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>
              {tr(locale, "Delete account", "Hisobni o‘chirish", "Удалить аккаунт")}
            </CardTitle>
            <p className="muted mt-2 text-sm">
              {tr(
                locale,
                "This permanently removes your FINORA workspace and financial records.",
                "FINORA ish maydoni va moliyaviy yozuvlar butunlay o‘chiriladi.",
                "Рабочая область FINORA и финансовые записи будут удалены без возможности восстановления.",
              )}
            </p>
          </CardHeader>
          {process.env.SUPABASE_SECRET_KEY ? (
            <SettingsForm
              action={deleteAccount}
              label={tr(
                locale,
                "Permanently delete account",
                "Hisobni butunlay o‘chirish",
                "Удалить аккаунт навсегда",
              )}
              destructive
            >
              {passwordAccount && <CurrentPassword locale={locale} id="delete-current-password" />}
              <div>
                <label className="field-label" htmlFor="delete-confirmation">
                  {tr(
                    locale,
                    "Type FINORA to confirm",
                    "Tasdiqlash uchun FINORA yozing",
                    "Введите FINORA для подтверждения",
                  )}
                </label>
                <input
                  className="field"
                  id="delete-confirmation"
                  name="confirmation"
                  autoComplete="off"
                  required
                  maxLength={6}
                />
              </div>
            </SettingsForm>
          ) : (
            <p className="muted text-sm">
              {tr(
                locale,
                "Account deletion requires server configuration.",
                "Hisobni o‘chirish uchun serverni sozlash kerak.",
                "Для удаления аккаунта требуется настройка сервера.",
              )}
            </p>
          )}
          <Link
            className="mt-4 inline-block text-sm text-primary underline-offset-4 hover:underline"
            href="/privacy"
          >
            {tr(locale, "Privacy policy", "Maxfiylik siyosati", "Политика конфиденциальности")}
          </Link>
        </Card>
      </div>
    </>
  );
}
