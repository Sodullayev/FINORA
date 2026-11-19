import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { BadgeCheck, UserRound } from "lucide-react";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { SettingsForm } from "@/components/forms/settings-form";
import { updateProfile } from "@/features/auth/account-actions";
import { asLocale, tr } from "@/i18n/locales";
import { getWorkspace } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: tr(asLocale(await getLocale()), "Profile", "Profil", "Профиль") };
}

export default async function ProfilePage() {
  const { user, profile, locale } = await getWorkspace();
  return (
    <>
      <PageHeader
        title={tr(locale, "Profile", "Profil", "Профиль")}
        description={tr(
          locale,
          "Manage how your name appears in your workspace.",
          "Ish maydonida ismingiz qanday ko‘rinishini boshqaring.",
          "Управляйте отображением имени в рабочей области.",
        )}
      />
      <Card className="max-w-xl">
        <CardHeader className="flex items-center gap-3">
          <span className="empty-icon" aria-hidden="true">
            <UserRound size={21} />
          </span>
          <CardTitle>
            {tr(locale, "Personal details", "Shaxsiy ma’lumotlar", "Личные данные")}
          </CardTitle>
        </CardHeader>
        <SettingsForm
          label={tr(locale, "Save profile", "Profilni saqlash", "Сохранить профиль")}
          action={updateProfile}
        >
          <div>
            <label className="field-label" htmlFor="profile-name">
              {tr(locale, "Display name", "Ko‘rinadigan ism", "Отображаемое имя")}
            </label>
            <input
              className="field"
              id="profile-name"
              name="name"
              autoComplete="name"
              required
              maxLength={80}
              defaultValue={profile.display_name ?? ""}
            />
          </div>
          <div>
            <p className="field-label">{tr(locale, "Email", "Elektron pochta", "Email")}</p>
            <p className="muted flex items-center gap-2 text-sm">
              <BadgeCheck size={16} className="text-income" aria-hidden="true" />
              {user.email}
            </p>
          </div>
        </SettingsForm>
      </Card>
    </>
  );
}
