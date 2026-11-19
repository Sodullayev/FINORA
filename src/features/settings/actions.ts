"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import Decimal from "decimal.js";
import type { AuthState } from "@/components/forms/auth-card";
import { currencySchema, dateSchema } from "@/features/finance/validation";
import { localDate } from "@/features/finance/format";
import { writeLocaleCookie } from "@/i18n/cookies";
import { locales, tr } from "@/i18n/locales";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOptionalWorkspace, getWorkspace } from "@/lib/supabase/server";
import { fetchOfficialRates } from "./cbu";
import { themes } from "./theme";
import { writeThemeCookie } from "./theme-cookie";

const preferenceSchema = z.object({
  locale: z.enum(locales),
  base_currency: currencySchema,
  theme: z.enum(themes),
});

const rateSchema = z
  .object({
    from: currencySchema,
    to: currencySchema,
    date: dateSchema,
    rate: z
      .string()
      .trim()
      .regex(/^\d{1,9}(?:[.,]\d{1,18})?$/)
      .transform((value) => value.replace(",", ".")),
  })
  .refine(({ from, to, rate }) => {
    const amount = new Decimal(rate);
    return from !== to && amount.gte("0.00000001") && amount.lte("100000000");
  });

export async function changeTheme(theme: string) {
  const preference = z.enum(themes).parse(theme);
  const workspace = await getOptionalWorkspace();
  if (workspace && preference !== workspace.profile.theme) {
    const { error } = await workspace.supabase
      .from("profiles")
      .update({ theme: preference })
      .eq("id", workspace.user.id);
    if (error) throw new Error("Unable to save your theme.");
  }
  await writeThemeCookie(preference);
}

export async function savePreferences(_prior: AuthState, form: FormData): Promise<AuthState> {
  const { supabase, user, locale } = await getWorkspace();
  const values = preferenceSchema.safeParse(Object.fromEntries(form));
  if (!values.success)
    return {
      error: tr(
        locale,
        "Choose a language, currency, and appearance.",
        "Til, valyuta va ko‘rinishni tanlang.",
        "Выберите язык, валюту и тему.",
      ),
    };
  const { error } = await supabase.from("profiles").update(values.data).eq("id", user.id);
  if (error)
    return {
      error: tr(
        locale,
        "Couldn’t save your preferences.",
        "Sozlamalarni saqlab bo‘lmadi.",
        "Не удалось сохранить настройки.",
      ),
    };
  await Promise.all([writeLocaleCookie(values.data.locale), writeThemeCookie(values.data.theme)]);
  revalidatePath("/", "layout");
  return {
    notice: tr(
      values.data.locale,
      "Preferences saved.",
      "Sozlamalar saqlandi.",
      "Настройки сохранены.",
    ),
  };
}

export async function saveNotificationPreferences(
  _prior: AuthState,
  form: FormData,
): Promise<AuthState> {
  const { supabase, user, locale } = await getWorkspace();
  const notification_preferences = {
    budgets: form.get("budgets") === "on",
    recurring: form.get("recurring") === "on",
    goals: form.get("goals") === "on",
    account: form.get("account") === "on",
  };
  const { error } = await supabase
    .from("profiles")
    .update({ notification_preferences })
    .eq("id", user.id);
  if (error)
    return {
      error: tr(
        locale,
        "Couldn’t save notification preferences.",
        "Bildirishnoma sozlamalari saqlanmadi.",
        "Не удалось сохранить настройки уведомлений.",
      ),
    };
  revalidatePath("/", "layout");
  return {
    notice: tr(
      locale,
      "Notification preferences saved.",
      "Bildirishnoma sozlamalari saqlandi.",
      "Настройки уведомлений сохранены.",
    ),
  };
}

export async function saveManualRate(_prior: AuthState, form: FormData): Promise<AuthState> {
  const { supabase, locale, timezone } = await getWorkspace();
  const values = rateSchema.safeParse(Object.fromEntries(form));
  if (!values.success || values.data.date > localDate(timezone)) {
    return {
      error: tr(
        locale,
        "Choose two different currencies, a positive rate, and an effective date through today.",
        "Ikki xil valyuta, musbat kurs va bugungacha amal qilish sanasini tanlang.",
        "Выберите две разные валюты, положительный курс и дату по сегодняшний день.",
      ),
    };
  }
  const { error } = await supabase
    .from("exchange_rates")
    .insert({
      base_currency: values.data.from,
      quote_currency: values.data.to,
      rate: values.data.rate,
      observed_at: values.data.date + "T00:00:00.000Z",
    })
    .select("id")
    .single();
  if (error?.code === "23505")
    return {
      error: tr(
        locale,
        "A manual rate already exists for this currency pair and date.",
        "Bu valyuta juftligi va sana uchun qo‘lda kiritilgan kurs mavjud.",
        "Для этой пары валют и даты уже есть курс, введённый вручную.",
      ),
    };
  if (error)
    return {
      error: tr(
        locale,
        "Couldn’t save the exchange rate.",
        "Valyuta kursini saqlab bo‘lmadi.",
        "Не удалось сохранить курс.",
      ),
    };
  revalidatePath("/", "layout");
  return {
    notice: tr(locale, "Exchange rate saved.", "Valyuta kursi saqlandi.", "Курс сохранён."),
  };
}

export async function refreshOfficialRates(): Promise<AuthState> {
  const { user, locale, timezone } = await getWorkspace();
  const admin = createAdminClient();
  try {
    if (!admin) throw new Error("Rates integration configuration is missing.");
    const rates = await fetchOfficialRates(localDate(timezone));
    const { data, error } = await admin.rpc("store_cbu_exchange_rates", {
      p_user_id: user.id,
      p_rates: rates,
    });
    if (error) throw new Error("Unable to store official exchange rates.");
    revalidatePath("/", "layout");
    return {
      notice: data
        ? tr(
            locale,
            "Official USD and EUR rates are up to date.",
            "Rasmiy USD va EUR kurslari yangilandi.",
            "Официальные курсы USD и EUR обновлены.",
          )
        : tr(
            locale,
            "You already have the latest official rates.",
            "Eng so‘nggi rasmiy kurslar allaqachon saqlangan.",
            "Последние официальные курсы уже сохранены.",
          ),
    };
  } catch {
    return {
      error: tr(
        locale,
        "Official rates are temporarily unavailable. You can enter a rate manually.",
        "Rasmiy kurslar vaqtincha mavjud emas. Kursni qo‘lda kiritish mumkin.",
        "Официальные курсы временно недоступны. Курс можно ввести вручную.",
      ),
    };
  }
}
