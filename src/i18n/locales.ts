export const locales = ["uz", "en", "ru"] as const;
export type Locale = (typeof locales)[number];

export const timezone = "Asia/Samarkand";
export const localeCookie = "finora-locale";
export const languageNames: Record<Locale, string> = {
  uz: "O‘zbekcha",
  en: "English",
  ru: "Русский",
};

export function asLocale(value: unknown): Locale {
  return value === "en" || value === "ru" ? value : "uz";
}

export function tr(locale: Locale, english: string, uzbek: string, russian: string): string {
  return { en: english, uz: uzbek, ru: russian }[locale];
}

export function intlLocale(locale: Locale): string {
  return { en: "en-GB", uz: "uz-UZ", ru: "ru-RU" }[locale];
}
