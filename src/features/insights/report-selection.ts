import { tr, type Locale } from "@/i18n/locales";
import { lastOfMonth, type DateRange } from "@/lib/finance/dates";
import { monthSchema } from "@/features/plans/schema";

export const reportKinds = [
  "monthly",
  "yearly",
  "income",
  "expense",
  "category",
  "budget",
] as const;
export type ReportKind = (typeof reportKinds)[number];
export type ReportUnit = "month" | "year";
export type ReportSelection = { kind: ReportKind; range: DateRange };

export function reportName(locale: Locale, kind: ReportKind) {
  const t = (en: string, uz: string, ru: string) => tr(locale, en, uz, ru);
  return {
    monthly: t("Monthly financial report", "Oylik moliyaviy hisobot", "Месячный финансовый отчёт"),
    yearly: t("Yearly financial report", "Yillik moliyaviy hisobot", "Годовой финансовый отчёт"),
    income: t("Income report", "Daromadlar hisoboti", "Отчёт о доходах"),
    expense: t("Expense report", "Xarajatlar hisoboti", "Отчёт о расходах"),
    category: t("Category report", "Toifalar hisoboti", "Отчёт по категориям"),
    budget: t("Budget report", "Byudjetlar hisoboti", "Отчёт по бюджетам"),
  }[kind];
}

export function parseReportSelection(
  query: URLSearchParams,
  today: string,
): ReportSelection | null {
  const requested = query.get("kind") ?? "monthly";
  const kind = reportKinds.find((item) => item === requested);
  if (!kind) return null;
  const unit =
    kind === "yearly" ? "year" : kind === "monthly" ? "month" : (query.get("unit") ?? "month");
  if (unit === "year") {
    const year = query.get("year") ?? today.slice(0, 4);
    return /^(?!0000)[0-9]{4}$/.test(year)
      ? { kind, range: { from: year + "-01-01", to: year + "-12-31" } }
      : null;
  }
  if (unit === "month") {
    const month = monthSchema.safeParse(query.get("month") ?? today.slice(0, 7));
    if (!month.success) return null;
    const from = month.data + "-01";
    return { kind, range: { from, to: lastOfMonth(from) } };
  }
  return null;
}
