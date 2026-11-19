import type { Locale } from "./locales";

export const messages = {
  en: {
    common: {
      skip: "Skip to content",
      error: "We couldn’t load this page",
      retry: "Try again",
      notFound: "Page not found",
      home: "Back to home",
    },
  },
  uz: {
    common: {
      skip: "Asosiy tarkibga o‘tish",
      error: "Sahifani yuklab bo‘lmadi",
      retry: "Qayta urinib ko‘ring",
      notFound: "Sahifa topilmadi",
      home: "Bosh sahifaga qaytish",
    },
  },
  ru: {
    common: {
      skip: "Перейти к содержимому",
      error: "Не удалось загрузить страницу",
      retry: "Попробовать ещё раз",
      notFound: "Страница не найдена",
      home: "Вернуться на главную",
    },
  },
} satisfies Record<Locale, { common: Record<string, string> }>;
