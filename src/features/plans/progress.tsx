import { intlLocale, tr, type Locale } from "@/i18n/locales";
import { percent } from "@/features/finance/format";
import { cn } from "@/lib/utils";

export function budgetLevel(spent: bigint, limit: bigint, warning: number) {
  if (spent > limit) return "over";
  if (spent * 100n >= BigInt(warning) * limit) return "warning";
  return "normal";
}

export function Progress({
  locale,
  current,
  target,
  label,
  tone = "normal",
}: {
  locale: Locale;
  current: bigint;
  target: bigint;
  label: string;
  tone?: "normal" | "warning" | "over" | "complete";
}) {
  const usage = percent(current, target) ?? 0;
  const filled = Math.min(100, Math.max(0, usage));
  const formattedUsage = new Intl.NumberFormat(intlLocale(locale), {
    style: "percent",
    maximumFractionDigits: 1,
  }).format(usage / 100);
  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="muted">{label}</span>
        <strong className="tabular-nums">{formattedUsage}</strong>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={filled}
        aria-valuetext={formattedUsage}
        className="h-2 overflow-hidden rounded-full bg-muted"
      >
        <span
          className={cn(
            "block h-2 rounded-full",
            tone === "normal" && "bg-primary",
            tone === "warning" && "bg-amber-500",
            tone === "over" && "bg-rose-500",
            tone === "complete" && "bg-emerald-500",
          )}
          style={{ width: filled + "%" }}
        />
      </div>
    </div>
  );
}

export function BudgetBadge({
  locale,
  level,
}: {
  locale: Locale;
  level: ReturnType<typeof budgetLevel>;
}) {
  if (level === "normal") return null;
  return (
    <span
      className={cn(
        "pill shrink-0",
        level === "over" ? "text-expense" : "text-amber-700 dark:text-amber-300",
      )}
    >
      {level === "over"
        ? tr(locale, "Exceeded", "Limitdan oshdi", "Превышен")
        : tr(locale, "At warning threshold", "Ogohlantirish chegarasida", "Достигнут порог")}
    </span>
  );
}
