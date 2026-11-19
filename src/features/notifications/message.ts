import { Bell, CalendarClock, Gauge, PiggyBank, Wallet } from "lucide-react";
import { z } from "zod";
import { categoryName } from "@/features/finance/categories";
import { displayDate } from "@/features/finance/format";
import { intlLocale, tr, type Locale } from "@/i18n/locales";

export type Notification = {
  id: string;
  type: string;
  payload: unknown;
  created_at: string;
  read_at: string | null;
};

const payloadSchema = z.object({
  name: z.string(),
  category_key: z.string().nullable().optional(),
  date: z.iso.date().optional(),
  percent: z.number().optional(),
  partial: z.boolean().optional(),
  event: z.enum(["created", "archived", "reopened"]).optional(),
});

export function notificationMessage(locale: Locale, item: Notification) {
  const t = (en: string, uz: string, ru: string) => tr(locale, en, uz, ru);
  const payload = payloadSchema.safeParse(item.payload);
  const unknown = t("Workspace activity", "Ish maydoni faoliyati", "Событие рабочей области");
  if (!payload.success) return { title: unknown, body: "", icon: Bell, href: "/dashboard" };
  const values = payload.data;
  const date = values.date ? displayDate(locale, values.date) : "";
  switch (item.type) {
    case "budget_threshold":
    case "budget_exceeded": {
      const name = categoryName(locale, {
        name: values.name,
        default_key: values.category_key ?? null,
      });
      const usage =
        values.percent !== undefined
          ? new Intl.NumberFormat(intlLocale(locale), {
              style: "percent",
              maximumFractionDigits: 1,
            }).format(values.percent / 100)
          : "";
      return {
        title:
          item.type === "budget_exceeded"
            ? t("Budget exceeded", "Byudjet limiti oshdi", "Бюджет превышен")
            : t(
                "Budget threshold reached",
                "Byudjet chegarasiga yetildi",
                "Достигнут порог бюджета",
              ),
        body: [
          name,
          usage,
          date,
          values.partial ? t("Partial total", "Qisman jami", "Неполный итог") : "",
        ]
          .filter(Boolean)
          .join(" · "),
        icon: Gauge,
        href: values.date ? "/budgets?month=" + values.date.slice(0, 7) : "/budgets",
      };
    }
    case "recurring_upcoming":
      return {
        title: t(
          "Upcoming recurring transaction",
          "Yaqin takroriy tranzaksiya",
          "Предстоящая регулярная операция",
        ),
        body: [values.name, date].filter(Boolean).join(" · "),
        icon: CalendarClock,
        href: "/recurring",
      };
    case "goal_completed":
      return {
        title: t(
          "Savings goal reached",
          "Jamg‘arma maqsadiga erishildi",
          "Цель накоплений достигнута",
        ),
        body: values.name,
        icon: PiggyBank,
        href: "/goals",
      };
    case "account_event":
      return {
        title:
          values.event === "created"
            ? t("Account added", "Hisob qo‘shildi", "Счёт добавлен")
            : values.event === "archived"
              ? t("Account archived", "Hisob arxivlandi", "Счёт отправлен в архив")
              : t("Account reopened", "Hisob qayta ochildi", "Счёт восстановлен"),
        body: values.name,
        icon: Wallet,
        href: "/accounts",
      };
    default:
      return { title: unknown, body: values.name, icon: Bell, href: "/dashboard" };
  }
}
