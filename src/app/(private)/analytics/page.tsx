import type { Metadata } from "next";
import Link from "next/link";
import { Info, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { FinancialChart, type FinancialPoint } from "@/components/charts/financial-chart";
import { PageHeader } from "@/components/ui/page-header";
import { categoryName } from "@/features/finance/categories";
import { getAccounts, getCategories } from "@/features/finance/data";
import { displayDate, localDate, money, percent } from "@/features/finance/format";
import { currencies, type Currency } from "@/features/finance/model";
import { getLedger, getRates, getSavingsEntries } from "@/features/insights/data";
import { bucketLabel, plottable, trendPoints } from "@/features/insights/points";
import { RangeFilters } from "@/features/insights/range-filters";
import { getBudgetStatuses, getSavingsGoals } from "@/features/plans/data";
import { BudgetBadge, budgetLevel, Progress } from "@/features/plans/progress";
import { intlLocale, tr, type Locale } from "@/i18n/locales";
import {
  addConverted,
  addNative,
  amountSummary,
  cashFlow,
  cashFlowBuckets,
  complete,
  expenseGroups,
  valueLedger,
} from "@/lib/finance/calculations";
import {
  bucketFor,
  chooseGrain,
  dateBuckets,
  monthStart,
  precedingRange,
  resolveRange,
  type DateQuery,
  type DateRange,
} from "@/lib/finance/dates";
import { convertMinor, createRateLookup } from "@/lib/finance/rates";
import { getWorkspace } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getWorkspace();
  return { title: tr(locale, "Analytics", "Tahlil", "Аналитика") };
}

const unidentified = (locale: Locale) => tr(locale, "Uncategorized", "Toifasiz", "Без категории");

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="panel grid min-w-0 gap-4">
      <header className="grid gap-1">
        <h2 className="section-title">{title}</h2>
        {description && <p className="muted text-sm">{description}</p>}
      </header>
      {children}
    </section>
  );
}

function comparisonPoint(
  locale: Locale,
  currency: Currency,
  range: DateRange,
  value: ReturnType<typeof cashFlow>,
): FinancialPoint {
  return {
    label: displayDate(locale, range.from) + " – " + displayDate(locale, range.to),
    values: {
      income: plottable(value.income),
      expense: plottable(value.expense),
    },
    formatted: {
      income: money(locale, value.income.minor, currency),
      expense: money(locale, value.expense.minor, currency),
    },
  };
}

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<DateQuery & { account?: string; category?: string }>;
}) {
  const [{ supabase, user, profile, locale, timezone }, params] = await Promise.all([
    getWorkspace(),
    searchParams,
  ]);
  const t = (en: string, uz: string, ru: string) => tr(locale, en, uz, ru);
  const today = localDate(timezone);
  const range = resolveRange(params, today, "six-months");
  const [accounts, categories, rawRates, goals, goalEntries] = await Promise.all([
    getAccounts(supabase, user.id),
    getCategories(supabase, user.id),
    getRates(supabase, user.id, range.to),
    getSavingsGoals(supabase, user.id),
    getSavingsEntries(supabase, user.id, range),
  ]);
  const account = accounts.find((value) => value.id === params.account)?.id;
  const category = categories.find((value) => value.id === params.category)?.id;
  const scope = { account, category };
  const earlierMonth = precedingRange(range, "month");
  const earlierYear = precedingRange(range, "year");
  const [currentRows, previousMonthRows, previousYearRows, budgets] = await Promise.all([
    getLedger(supabase, user.id, range, scope),
    earlierMonth ? getLedger(supabase, user.id, earlierMonth, scope) : [],
    earlierYear ? getLedger(supabase, user.id, earlierYear, scope) : [],
    getBudgetStatuses(supabase, user.id, monthStart(range.from), monthStart(range.to)),
  ]);
  const rates = createRateLookup(rawRates);
  const currency = profile.base_currency;
  const entries = valueLedger(currentRows, currency, rates);
  const flows = cashFlow(entries);
  const previousMonth = cashFlow(valueLedger(previousMonthRows, currency, rates));
  const previousYear = cashFlow(valueLedger(previousYearRows, currency, rates));
  const compared = [flows, previousMonth, previousYear];
  const missing = compared.some(({ income, expense }) => income.missing > 0 || expense.missing > 0);
  const stale = compared.some(({ income, expense }) => income.stale > 0 || expense.stale > 0);
  const showNativeFlows = [flows.nativeIncome, flows.nativeExpense].some((totals) =>
    [...totals.keys()].some((native) => native !== currency),
  );
  const grain = chooseGrain(range);
  const trends = entries.length
    ? trendPoints(locale, currency, cashFlowBuckets(entries, range, grain), grain)
    : [];
  const categoryById = new Map(categories.map((item) => [item.id, item]));
  const goalById = new Map(goals.map((goal) => [goal.id, goal]));
  const flowSeries = [
    { key: "income", label: t("Income", "Daromad", "Доходы"), color: "var(--income)" },
    { key: "expense", label: t("Expenses", "Xarajatlar", "Расходы"), color: "var(--expense)" },
  ];
  const chartEmpty = t(
    "No amounts to chart for this selection.",
    "Bu tanlov uchun diagrammada ko‘rsatadigan summa yo‘q.",
    "Для выбранных условий нет сумм для графика.",
  );
  const expenses = expenseGroups(entries).map(([id, group]) => {
    const metadata = id ? categoryById.get(id) : undefined;
    return {
      ...group,
      id,
      label: metadata ? categoryName(locale, metadata) : unidentified(locale),
      color: metadata?.color ?? "#8b5cf6",
    };
  });
  const expensePoints: FinancialPoint[] = expenses
    .filter((item) => item.amount.minor > 0n)
    .map(({ label, color, amount }) => ({
      label,
      color,
      values: { expense: Number(amount.minor) / 100 },
      formatted: { expense: money(locale, amount.minor, currency) },
    }));
  const biggest = expenses[0];
  const biggestShare =
    biggest && complete(flows.expense) ? percent(biggest.amount.minor, flows.expense.minor) : null;
  const shareLabel =
    biggestShare === null
      ? null
      : new Intl.NumberFormat(intlLocale(locale), {
          style: "percent",
          maximumFractionDigits: 1,
        }).format(biggestShare / 100);

  const savedByBucket = new Map(dateBuckets(range, grain).map(({ key }) => [key, amountSummary()]));
  const nativeSavings = new Map<Currency, bigint>();
  let savingsMissing = 0;
  let savingsStale = 0;
  for (const entry of goalEntries) {
    const goal = goalById.get(entry.goal_id);
    const bucket = savedByBucket.get(bucketFor(entry.occurred_on, grain));
    if (!goal || !bucket) continue;
    const amount = BigInt(entry.amount_minor) * (entry.kind === "contribution" ? 1n : -1n);
    addNative(nativeSavings, goal.currency, amount);
    const converted = convertMinor(amount, goal.currency, currency, entry.occurred_on, rates);
    if (converted.minor === null) savingsMissing++;
    if (converted.stale) savingsStale++;
    addConverted(bucket, converted);
  }
  const savingsPoints: FinancialPoint[] = goalEntries.length
    ? [...savedByBucket].map(([key, value]) => ({
        label: bucketLabel(locale, key, grain),
        values: { saved: plottable(value) },
        formatted: { saved: money(locale, value.minor, currency) },
      }))
    : [];
  const currentPoint = comparisonPoint(locale, currency, range, flows);
  const monthPoints =
    earlierMonth && (entries.length || previousMonthRows.length)
      ? [comparisonPoint(locale, currency, earlierMonth, previousMonth), currentPoint]
      : [];
  const yearPoints =
    earlierYear && (entries.length || previousYearRows.length)
      ? [comparisonPoint(locale, currency, earlierYear, previousYear), currentPoint]
      : [];
  const rateLink = t("Exchange rates", "Valyuta kurslari", "Курсы валют");
  const chosenBudgets = category
    ? budgets.filter((item) => item.category_id === category)
    : budgets;

  return (
    <div className="grid gap-6">
      <PageHeader
        title={t("Analytics", "Tahlil", "Аналитика")}
        description={t(
          "Review income, spending, and savings across the dates you select.",
          "Tanlangan davr uchun daromad, xarajat va jamg‘armalarni tahlil qiling.",
          "Изучайте доходы, расходы и накопления за выбранный период.",
        )}
      />
      <RangeFilters
        locale={locale}
        range={range}
        action="/analytics"
        accounts={accounts}
        categories={categories.map((item) => ({ id: item.id, label: categoryName(locale, item) }))}
        account={account}
        category={category}
      />

      {(missing || stale || savingsMissing > 0 || savingsStale > 0) && (
        <div className="panel flex items-start gap-3 text-sm" role="status">
          <TriangleAlert
            size={18}
            className="mt-0.5 shrink-0 text-[var(--warn)]"
            aria-hidden="true"
          />
          <div className="grid gap-2">
            {(missing || savingsMissing > 0) && (
              <p>
                {t(
                  "Missing exchange rates can leave gaps in the charts.",
                  "Kursi topilmagan yozuvlar sababli diagrammalarda bo‘sh joylar bo‘lishi mumkin.",
                  "Из-за отсутствующих курсов на графиках возможны пропуски.",
                )}
              </p>
            )}
            {(stale || savingsStale > 0) && (
              <p>
                {t(
                  "Some conversions use exchange rates over seven days old at the time of valuation.",
                  "Ayrim hisob-kitoblarda baholash sanasidan yetti kundan eski valyuta kurslari ishlatilgan.",
                  "Некоторые пересчёты используют курсы старше семи дней на дату оценки.",
                )}
              </p>
            )}
            <Link href="/settings" className="w-fit font-medium text-primary hover:underline">
              {rateLink}
            </Link>
          </div>
        </div>
      )}

      {(shareLabel || showNativeFlows || savingsMissing > 0) && (
        <Section title={t("Period highlights", "Davrning asosiy natijalari", "Итоги периода")}>
          {shareLabel && (
            <p className="flex items-start gap-2 text-sm">
              <Info size={17} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
              <span>
                {t(
                  biggest.label + " accounts for " + shareLabel + " of spending in this period.",
                  biggest.label +
                    " shu davrdagi xarajatlarning " +
                    shareLabel +
                    " qismini tashkil etadi.",
                  "Доля категории «" +
                    biggest.label +
                    "» в расходах за период — " +
                    shareLabel +
                    ".",
                )}
              </span>
            </p>
          )}
          {(showNativeFlows || savingsMissing > 0) && (
            <div className="flex flex-wrap gap-x-6 gap-y-3">
              {currencies
                .filter(
                  (value) =>
                    flows.nativeIncome.has(value) ||
                    flows.nativeExpense.has(value) ||
                    nativeSavings.has(value),
                )
                .map((native) => (
                  <dl key={native} className="grid gap-1 text-sm">
                    <dt className="font-semibold">{native}</dt>
                    {flows.nativeIncome.has(native) && (
                      <dd className="muted">
                        {flowSeries[0].label} ·{" "}
                        {money(locale, flows.nativeIncome.get(native) ?? 0n, native)}
                      </dd>
                    )}
                    {flows.nativeExpense.has(native) && (
                      <dd className="muted">
                        {flowSeries[1].label} ·{" "}
                        {money(locale, flows.nativeExpense.get(native) ?? 0n, native)}
                      </dd>
                    )}
                    {nativeSavings.has(native) && (
                      <dd className="muted">
                        {t("Net contributions", "Sof badallar", "Чистые пополнения")} ·{" "}
                        {money(locale, nativeSavings.get(native) ?? 0n, native)}
                      </dd>
                    )}
                  </dl>
                ))}
            </div>
          )}
        </Section>
      )}

      <div className="grid gap-4 xl:grid-cols-2">
        <Section
          title={t("Income trend", "Daromad tendensiyasi", "Динамика доходов")}
          description={currency}
        >
          <FinancialChart
            locale={locale}
            points={trends}
            series={[flowSeries[0]]}
            mode="area"
            emptyText={chartEmpty}
          />
        </Section>
        <Section
          title={t("Expense trend", "Xarajat tendensiyasi", "Динамика расходов")}
          description={currency}
        >
          <FinancialChart
            locale={locale}
            points={trends}
            series={[flowSeries[1]]}
            mode="area"
            emptyText={chartEmpty}
          />
        </Section>
        <Section
          title={t("Cash flow analysis", "Pul oqimi tahlili", "Анализ денежного потока")}
          description={t(
            "Income less expenses · " + currency,
            "Daromad minus xarajat · " + currency,
            "Доходы за вычетом расходов · " + currency,
          )}
        >
          <FinancialChart
            locale={locale}
            points={trends}
            series={[
              {
                key: "net",
                label: t("Net cash flow", "Sof pul oqimi", "Чистый поток"),
                color: "var(--brand)",
              },
            ]}
            mode="bar"
            emptyText={chartEmpty}
          />
        </Section>
        <Section
          title={t("Savings trend", "Jamg‘arma tendensiyasi", "Динамика накоплений")}
          description={t(
            "Net contributions across your savings goals · " + currency,
            "Jamg‘arma maqsadlari bo‘yicha sof badallar · " + currency,
            "Пополнения за вычетом снятий по всем целям · " + currency,
          )}
        >
          <FinancialChart
            locale={locale}
            points={savingsPoints}
            series={[
              {
                key: "saved",
                label: t("Net contributions", "Sof badallar", "Чистые пополнения"),
                color: "var(--brand)",
              },
            ]}
            mode="line"
            emptyText={chartEmpty}
          />
        </Section>
        <Section
          title={t("Monthly comparison", "Oylik taqqoslash", "Сравнение по месяцам")}
          description={t(
            "Selected dates and the corresponding period one month earlier.",
            "Tanlangan sanalar va bir oy oldingi mos davr.",
            "Выбранные даты и соответствующий период месяцем ранее.",
          )}
        >
          <FinancialChart
            locale={locale}
            points={monthPoints}
            series={flowSeries}
            emptyText={chartEmpty}
          />
        </Section>
        <Section
          title={t("Yearly comparison", "Yillik taqqoslash", "Сравнение по годам")}
          description={t(
            "Selected dates and the corresponding period one year earlier.",
            "Tanlangan sanalar va bir yil oldingi mos davr.",
            "Выбранные даты и соответствующий период годом ранее.",
          )}
        >
          <FinancialChart
            locale={locale}
            points={yearPoints}
            series={flowSeries}
            emptyText={chartEmpty}
          />
        </Section>
        <Section
          title={t("Spending by category", "Toifa bo‘yicha xarajatlar", "Расходы по категориям")}
          description={currency}
        >
          <FinancialChart
            locale={locale}
            points={expensePoints}
            series={[flowSeries[1]]}
            mode="donut"
            emptyText={chartEmpty}
          />
          {expenses.length > 0 && (
            <ul className="divide-y divide-border">
              {expenses.map(({ id, label, color, amount, native }) => (
                <li className="grid gap-1 py-2 text-sm" key={id ?? "uncategorized"}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex min-w-0 items-center gap-2">
                      <span
                        className="size-2.5 shrink-0 rounded-full"
                        style={{ background: color }}
                        aria-hidden="true"
                      />
                      {label}
                    </span>
                    {(amount.count !== amount.missing || amount.missing === 0) && (
                      <strong>{money(locale, amount.minor, currency)}</strong>
                    )}
                  </div>
                  {amount.missing > 0 && (
                    <span className="muted text-xs">
                      {[...native].map(([code, value]) => money(locale, value, code)).join(" · ")}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Section>
        <Section
          title={t("Budget performance", "Byudjet ko‘rsatkichlari", "Выполнение бюджетов")}
          description={t(
            "Full calendar months, across all accounts.",
            "Barcha hisoblar bo‘yicha to‘liq kalendar oylar.",
            "Полные календарные месяцы по всем счетам.",
          )}
        >
          {chosenBudgets.length ? (
            <ul className="divide-y divide-border">
              {chosenBudgets.map((budget) => {
                const type = categoryById.get(budget.category_id);
                const spent = BigInt(budget.spent_minor);
                const limit = BigInt(budget.limit_minor);
                const level = budgetLevel(spent, limit, budget.warning_percent);
                return (
                  <li key={budget.id} className="grid gap-2 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold text-sm">
                        {type ? categoryName(locale, type) : unidentified(locale)}{" "}
                        <span className="muted text-xs font-normal">
                          · {displayDate(locale, budget.month, { month: "short", year: "numeric" })}
                        </span>
                      </p>
                      <BudgetBadge locale={locale} level={level} />
                    </div>
                    <Progress
                      locale={locale}
                      current={spent}
                      target={limit}
                      tone={level}
                      label={
                        money(locale, spent, budget.currency) +
                        " / " +
                        money(locale, limit, budget.currency)
                      }
                    />
                    {budget.unconverted_count > 0 && (
                      <p className="muted text-xs">
                        {t(
                          "Subtotal uses available exchange rates.",
                          "Mavjud valyuta kurslari bo‘yicha jami.",
                          "Подытог по доступным курсам.",
                        )}
                      </p>
                    )}
                    {budget.stale_rate_count > 0 && (
                      <p className="muted text-xs">
                        {t(
                          "Some expenses use stale exchange rates.",
                          "Ayrim xarajatlar eskirgan valyuta kurslari bo‘yicha hisoblangan.",
                          "Часть расходов пересчитана по устаревшим курсам.",
                        )}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="muted grid min-h-[255px] place-items-center text-center text-sm">
              {t(
                "No budgets in these months.",
                "Bu oylarda byudjetlar yo‘q.",
                "В эти месяцы нет бюджетов.",
              )}
            </p>
          )}
        </Section>
      </div>
    </div>
  );
}
