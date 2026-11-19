import type { FinancialPoint } from "@/components/charts/financial-chart";
import { displayDate, money } from "@/features/finance/format";
import type { Currency } from "@/features/finance/model";
import type { Locale } from "@/i18n/locales";
import { complete, type AmountSummary, type cashFlowBuckets } from "@/lib/finance/calculations";
import type { Grain } from "@/lib/finance/dates";

export function bucketLabel(locale: Locale, date: string, grain: Grain) {
  return displayDate(
    locale,
    date,
    grain === "year"
      ? { year: "numeric" }
      : grain === "month"
        ? { month: "short", year: "2-digit" }
        : { month: "short", day: "numeric" },
  );
}

export function plottable(summary: AmountSummary) {
  return complete(summary) ? Number(summary.minor) / 100 : null;
}

export function trendPoints(
  locale: Locale,
  currency: Currency,
  buckets: ReturnType<typeof cashFlowBuckets>,
  grain: Grain,
): FinancialPoint[] {
  return buckets.map(({ key, income, expense }) => {
    const net = income.minor - expense.minor;
    return {
      label: bucketLabel(locale, key, grain),
      values: {
        income: plottable(income),
        expense: plottable(expense),
        net: complete(income) && complete(expense) ? Number(net) / 100 : null,
      },
      formatted: {
        income: money(locale, income.minor, currency),
        expense: money(locale, expense.minor, currency),
        net: money(locale, net, currency),
      },
    };
  });
}
