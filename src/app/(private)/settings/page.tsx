import type { Metadata } from "next";
import Link from "next/link";
import { Bell, Coins, Globe2, RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { SettingsForm } from "@/components/forms/settings-form";
import { localDate } from "@/features/finance/format";
import { currencies } from "@/features/finance/model";
import {
  refreshOfficialRates,
  saveManualRate,
  saveNotificationPreferences,
  savePreferences,
} from "@/features/settings/actions";
import { RateHistory } from "@/features/settings/rate-history";
import { themes } from "@/features/settings/theme";
import { languageNames, locales, tr } from "@/i18n/locales";
import type { RateRow } from "@/lib/finance/rates";
import { getWorkspace } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getWorkspace();
  return { title: tr(locale, "Settings", "Sozlamalar", "Настройки") };
}

export default async function SettingsPage() {
  const { supabase, user, profile, locale, timezone } = await getWorkspace();
  const t = (en: string, uz: string, ru: string) => tr(locale, en, uz, ru);
  const today = localDate(timezone);
  const rates = await supabase
    .from("exchange_rates")
    .select("id,base_currency,quote_currency,rate::text,source,observed_at,created_at")
    .eq("user_id", user.id)
    .order("observed_at", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(25)
    .overrideTypes<RateRow[], { merge: false }>();
  if (rates.error) throw new Error("Unable to read exchange rates.");

  const themeLabels = {
    dark: t("Dark", "Qorong‘i", "Тёмная"),
    light: t("Light", "Yorug‘", "Светлая"),
    system: t("System", "Qurilma sozlamasi", "Системная"),
  };
  const preferenceLabels = {
    budgets: t(
      "Budget warnings and limits",
      "Byudjet ogohlantirishlari va limitlari",
      "Пороги и лимиты бюджета",
    ),
    recurring: t(
      "Upcoming recurring transactions",
      "Yaqin takroriy tranzaksiyalar",
      "Предстоящие регулярные операции",
    ),
    goals: t(
      "Savings goals reached",
      "Jamg‘arma maqsadlariga erishish",
      "Достижение целей накоплений",
    ),
    account: t(
      "Financial account activity",
      "Moliyaviy hisobdagi o‘zgarishlar",
      "События финансовых счетов",
    ),
  };
  const preferences = Object.entries(preferenceLabels) as [keyof typeof preferenceLabels, string][];

  return (
    <div className="max-w-5xl">
      <PageHeader
        title={t("Settings", "Sozlamalar", "Настройки")}
        description={t(
          "Customize how FINORA shows your finances.",
          "FINORA moliyangizni qanday ko‘rsatishini sozlang.",
          "Настройте отображение своих финансов в FINORA.",
        )}
      />
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex items-center gap-3">
            <span className="empty-icon">
              <Globe2 size={21} aria-hidden="true" />
            </span>
            <CardTitle>
              {t("Workspace preferences", "Ish maydoni sozlamalari", "Настройки рабочей области")}
            </CardTitle>
          </CardHeader>
          <SettingsForm
            action={savePreferences}
            label={t("Save preferences", "Sozlamalarni saqlash", "Сохранить настройки")}
          >
            <label className="field-label">
              {t("Language", "Til", "Язык")}
              <select className="field mt-1.5" name="locale" defaultValue={profile.locale}>
                {locales.map((language) => (
                  <option key={language} value={language}>
                    {languageNames[language]}
                  </option>
                ))}
              </select>
            </label>
            <label className="field-label">
              {t(
                "Base reporting currency",
                "Hisobotning asosiy valyutasi",
                "Основная валюта отчётов",
              )}
              <select
                className="field mt-1.5"
                name="base_currency"
                defaultValue={profile.base_currency}
              >
                {currencies.map((currency) => (
                  <option key={currency}>{currency}</option>
                ))}
              </select>
            </label>
            <label className="field-label">
              {t("Appearance", "Ko‘rinish", "Оформление")}
              <select className="field mt-1.5" name="theme" defaultValue={profile.theme}>
                {themes.map((theme) => (
                  <option key={theme} value={theme}>
                    {themeLabels[theme]}
                  </option>
                ))}
              </select>
            </label>
          </SettingsForm>
        </Card>

        <Card id="notification-preferences" className="scroll-mt-20">
          <CardHeader className="flex items-center gap-3">
            <span className="empty-icon">
              <Bell size={21} aria-hidden="true" />
            </span>
            <CardTitle>
              {t("Notification preferences", "Bildirishnoma sozlamalari", "Настройки уведомлений")}
            </CardTitle>
          </CardHeader>
          <SettingsForm
            action={saveNotificationPreferences}
            label={t("Save notifications", "Bildirishnomalarni saqlash", "Сохранить уведомления")}
          >
            {preferences.map(([name, label]) => (
              <label
                className="flex min-h-10 items-center gap-3 rounded-lg border px-3 py-2 text-sm"
                key={name}
              >
                <input
                  type="checkbox"
                  className="size-4 accent-primary"
                  name={name}
                  defaultChecked={profile.notification_preferences[name]}
                />
                <span>{label}</span>
              </label>
            ))}
          </SettingsForm>
        </Card>

        <Card id="exchange-rates" className="scroll-mt-20">
          <CardHeader>
            <div className="flex items-center gap-3">
              <span className="empty-icon">
                <Coins size={21} aria-hidden="true" />
              </span>
              <CardTitle>
                {t("Add an exchange rate", "Valyuta kursini qo‘shish", "Добавить курс валют")}
              </CardTitle>
            </div>
            <p className="muted mt-3 text-sm">
              {t(
                "Enter how much quote currency equals one unit of the base currency.",
                "Asosiy valyutaning bir birligiga teng kotirovka valyutasi miqdorini kiriting.",
                "Укажите, сколько единиц валюты котировки равны одной единице базовой валюты.",
              )}
            </p>
          </CardHeader>
          <SettingsForm
            action={saveManualRate}
            label={t("Save exchange rate", "Kursni saqlash", "Сохранить курс")}
          >
            <div className="grid grid-cols-2 gap-3">
              <label className="field-label">
                {t("Base currency", "Asosiy valyuta", "Базовая валюта")}
                <select name="from" className="field mt-1.5" defaultValue="USD">
                  {currencies.map((currency) => (
                    <option key={currency}>{currency}</option>
                  ))}
                </select>
              </label>
              <label className="field-label">
                {t("Quote currency", "Kotirovka valyutasi", "Валюта котировки")}
                <select name="to" className="field mt-1.5" defaultValue="UZS">
                  {currencies.map((currency) => (
                    <option key={currency}>{currency}</option>
                  ))}
                </select>
              </label>
            </div>
            <label className="field-label">
              {t("Rate", "Kurs", "Курс")}
              <input
                className="field mt-1.5"
                name="rate"
                inputMode="decimal"
                maxLength={28}
                required
              />
            </label>
            <label className="field-label">
              {t("Effective date", "Amal qilish sanasi", "Дата действия")}
              <input
                className="field mt-1.5"
                type="date"
                name="date"
                max={today}
                defaultValue={today}
                required
              />
            </label>
          </SettingsForm>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>
              {t("Exchange rate history", "Valyuta kurslari tarixi", "История курсов валют")}
            </CardTitle>
            <p className="muted mt-2 text-sm">
              {t(
                "Rates older than seven days are marked stale.",
                "Yetti kundan eski kurslar eskirgan deb belgilanadi.",
                "Курсы старше семи дней отмечаются как устаревшие.",
              )}
            </p>
          </CardHeader>
          {process.env.SUPABASE_SECRET_KEY && (
            <SettingsForm
              action={refreshOfficialRates}
              label={t(
                "Fetch official rates",
                "Rasmiy kurslarni olish",
                "Загрузить официальные курсы",
              )}
            >
              <p className="muted flex items-center gap-2 text-xs">
                <RefreshCw size={14} aria-hidden="true" />
                <Link
                  href="https://www.cbu.uz/en/arkhiv-kursov-valyut/veb-masteram/"
                  className="underline underline-offset-3"
                  target="_blank"
                  rel="noreferrer"
                >
                  {t(
                    "Central Bank of Uzbekistan",
                    "O‘zbekiston Markaziy banki",
                    "Центральный банк Узбекистана",
                  )}
                </Link>
              </p>
            </SettingsForm>
          )}
          <RateHistory rows={rates.data} today={today} locale={locale} />
        </Card>
      </div>
    </div>
  );
}
