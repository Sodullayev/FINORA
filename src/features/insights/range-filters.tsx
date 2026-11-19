"use client";

import { useState } from "react";
import { CalendarDays, Filter } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InlineError } from "@/components/ui/feedback";
import { displayDate } from "@/features/finance/format";
import { tr, type Locale } from "@/i18n/locales";
import { periods, type Period, type RangeSelection } from "@/lib/finance/dates";

function periodNames(locale: Locale): Record<Period, string> {
  const t = (en: string, uz: string, ru: string) => tr(locale, en, uz, ru);
  return {
    today: t("Today", "Bugun", "Сегодня"),
    week: t("This week", "Shu hafta", "Эта неделя"),
    month: t("This month", "Shu oy", "Этот месяц"),
    "last-month": t("Last month", "O‘tgan oy", "Прошлый месяц"),
    "three-months": t("Last 3 months", "Oxirgi 3 oy", "Последние 3 месяца"),
    "six-months": t("Last 6 months", "Oxirgi 6 oy", "Последние 6 месяцев"),
    year: t("This year", "Shu yil", "Этот год"),
    custom: t("Custom date range", "Sana oralig‘i", "Свой период"),
  };
}

export function RangeFilters({
  locale,
  range,
  action,
  accounts,
  categories,
  account,
  category,
}: {
  locale: Locale;
  range: RangeSelection;
  action: "/dashboard" | "/analytics";
  accounts?: { id: string; name: string }[];
  categories?: { id: string; label: string }[];
  account?: string;
  category?: string;
}) {
  const [period, setPeriod] = useState(range.period);
  const t = (en: string, uz: string, ru: string) => tr(locale, en, uz, ru);
  const labels = periodNames(locale);

  return (
    <section className="panel grid gap-4">
      <p className="muted flex flex-wrap items-center gap-2 text-sm">
        <CalendarDays size={17} className="text-primary" aria-hidden="true" />
        <span>
          <time dateTime={range.from}>{displayDate(locale, range.from)}</time>
          {range.from !== range.to && (
            <>
              {" "}
              – <time dateTime={range.to}>{displayDate(locale, range.to)}</time>
            </>
          )}
        </span>
      </p>
      {range.invalid && (
        <InlineError>
          {t(
            "Enter a valid start date and end date.",
            "Boshlanish va yakun sanalarini to‘g‘ri kiriting.",
            "Введите корректные даты начала и окончания.",
          )}
        </InlineError>
      )}
      <form action={action} className="flex flex-wrap items-end gap-3">
        <div className="w-full sm:w-auto">
          <label htmlFor="insight-range" className="field-label">
            {t("Period", "Davr", "Период")}
          </label>
          <select
            id="insight-range"
            name="range"
            className="field"
            value={period}
            onChange={(event) => setPeriod(event.target.value as Period)}
          >
            {periods.map((period) => (
              <option key={period} value={period}>
                {labels[period]}
              </option>
            ))}
          </select>
        </div>
        {period === "custom" && (
          <>
            <div className="w-full sm:w-auto">
              <label htmlFor="insight-from" className="field-label">
                {t("From", "Boshlanish", "С")}
              </label>
              <input
                id="insight-from"
                type="date"
                name="from"
                className="field"
                required
                defaultValue={range.from}
                min="0001-01-01"
                max="9999-12-31"
              />
            </div>
            <div className="w-full sm:w-auto">
              <label htmlFor="insight-to" className="field-label">
                {t("To", "Yakun", "По")}
              </label>
              <input
                id="insight-to"
                type="date"
                name="to"
                className="field"
                required
                defaultValue={range.to}
                min="0001-01-01"
                max="9999-12-31"
              />
            </div>
          </>
        )}
        {accounts && (
          <div className="w-full min-w-0 sm:w-44">
            <label htmlFor="insight-account" className="field-label">
              {t("Account", "Hisob", "Счёт")}
            </label>
            <select
              id="insight-account"
              name="account"
              className="field"
              defaultValue={account ?? ""}
            >
              <option value="">{t("All accounts", "Barcha hisoblar", "Все счета")}</option>
              {accounts.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </div>
        )}
        {categories && (
          <div className="w-full min-w-0 sm:w-44">
            <label htmlFor="insight-category" className="field-label">
              {t("Category", "Toifa", "Категория")}
            </label>
            <select
              id="insight-category"
              name="category"
              className="field"
              defaultValue={category ?? ""}
            >
              <option value="">{t("All categories", "Barcha toifalar", "Все категории")}</option>
              {categories.map(({ id, label }) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        )}
        <Button type="submit" variant="outline">
          <Filter size={15} aria-hidden="true" />
          {t("Apply filters", "Filtrlarni qo‘llash", "Применить фильтры")}
        </Button>
      </form>
    </section>
  );
}
