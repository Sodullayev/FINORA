import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  ChartNoAxesCombined,
  Gauge,
  Plus,
  Wallet,
} from "lucide-react";
import { FinancialChart } from "@/components/charts/financial-chart";
import { DashboardPanel, Metric } from "@/components/dashboard/panel";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { getCategories, getAccounts } from "@/features/finance/data";
import { categoryName } from "@/features/finance/categories";
import { displayDate, localDate, money, percent } from "@/features/finance/format";
import type { Currency } from "@/features/finance/model";
import { getLedger, getOpening, getRates, getUpcoming } from "@/features/insights/data";
import { RangeFilters } from "@/features/insights/range-filters";
import { getBudgetStatuses, getSavingsGoals } from "@/features/plans/data";
import { budgetLevel, Progress } from "@/features/plans/progress";
import { intlLocale, tr } from "@/i18n/locales";
import {
  addConverted,
  amountSummary,
  balanceHistory,
  cashFlow,
  cashFlowBuckets,
  complete,
  expenseGroups,
  valueLedger,
  type AmountSummary,
} from "@/lib/finance/calculations";
import {
  chooseGrain,
  monthStart,
  resolveRange,
  type DateQuery,
  type Grain,
} from "@/lib/finance/dates";
import { convertMinor, createRateLookup } from "@/lib/finance/rates";
import { getWorkspace } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getWorkspace();
  return { title: tr(locale, "Overview", "Umumiy ko‘rinish", "Обзор") };
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<DateQuery>;
}) {
  const [{ supabase, user, profile, locale, timezone }, query] = await Promise.all([
    getWorkspace(),
    searchParams,
  ]);
  const t = (en: string, uz: string, ru: string) => tr(locale, en, uz, ru);
  const today = localDate(timezone);
  const range = resolveRange(query, today);
  const grain = chooseGrain(range);
  const cashFlowGrain = grain === "year" ? "year" : "month";
  const budgetMonth = monthStart(today);
  const base = profile.base_currency;
  const [accounts, categories, rows, quotes, opening, budgets, goals, upcoming] = await Promise.all(
    [
      getAccounts(supabase, user.id),
      getCategories(supabase, user.id),
      getLedger(supabase, user.id, range, { includeTransfers: true }),
      getRates(supabase, user.id, range.to > today ? range.to : today),
      getOpening(supabase, range.from),
      getBudgetStatuses(supabase, user.id, budgetMonth),
      getSavingsGoals(supabase, user.id),
      getUpcoming(supabase, user.id, today),
    ],
  );
  const rates = createRateLookup(quotes);
  const entries = valueLedger(rows, base, rates);
  const flow = cashFlow(entries);
  const balance = balanceHistory(accounts, opening, rows, range, grain, base, rates);
  const ending = balance.at(-1);
  const byCategory = new Map(categories.map((category) => [category.id, category]));
  const groups = expenseGroups(entries);
  const budgetSpent = amountSummary();
  const budgetLimit = amountSummary();
  for (const budget of budgets) {
    addConverted(
      budgetSpent,
      convertMinor(BigInt(budget.spent_minor), budget.currency, base, today, rates),
    );
    addConverted(
      budgetLimit,
      convertMinor(BigInt(budget.limit_minor), budget.currency, base, today, rates),
    );
    budgetSpent.missing += budget.unconverted_count;
    budgetSpent.stale += budget.stale_rate_count;
  }
  const fmt = (amount: bigint, currency: Currency = base) => money(locale, amount, currency);
  const val = (summary?: AmountSummary) =>
    summary && complete(summary) ? fmt(summary.minor) : "—";
  const native = (values?: Map<Currency, bigint>) =>
    values && values.size > 0
      ? [...values].map(([code, amount]) => fmt(amount, code)).join(" · ")
      : undefined;
  const percentage = (value: number | null) =>
    value === null
      ? "—"
      : new Intl.NumberFormat(intlLocale(locale), {
          style: "percent",
          maximumFractionDigits: 1,
        }).format(value / 100);
  const netComplete = complete(flow.income) && complete(flow.expense);
  const budgetPercentage =
    complete(budgetSpent) && complete(budgetLimit)
      ? percent(budgetSpent.minor, budgetLimit.minor)
      : null;
  const missing =
    !netComplete ||
    Boolean(ending?.reporting.missing) ||
    budgetSpent.missing > 0 ||
    budgetLimit.missing > 0;
  const stale =
    flow.income.stale +
      flow.expense.stale +
      (ending?.reporting.stale ?? 0) +
      budgetSpent.stale +
      budgetLimit.stale >
    0;
  const labels = {
    income: t("Income", "Daromad", "Доход"),
    expense: t("Expenses", "Xarajatlar", "Расходы"),
    net: t("Net cash flow", "Sof pul oqimi", "Чистый денежный поток"),
    balance: t("Total balance", "Jami qoldiq", "Общий баланс"),
    all: t("View all", "Barchasini ko‘rish", "Все записи"),
    uncategorized: t("Uncategorized", "Toifasiz", "Без категории"),
    noChart: t(
      "No activity in this period.",
      "Bu davrda amallar yo‘q.",
      "За этот период операций нет.",
    ),
    unavailable: t("Rate unavailable", "Kurs mavjud emas", "Курс недоступен"),
  };
  const titleFor = (id: string | null) => {
    const category = id ? byCategory.get(id) : undefined;
    return category ? categoryName(locale, category) : labels.uncategorized;
  };
  const labelFor = (date: string, unit: Grain) =>
    displayDate(
      locale,
      date,
      unit === "year"
        ? { year: "numeric" }
        : unit === "month"
          ? { month: "short", year: "numeric" }
          : { month: "short", day: "numeric" },
    );
  const chartValue = (amount: bigint | null) => (amount === null ? null : Number(amount) / 100);
  const noCategoryData = groups.length === 0 ? labels.noChart : labels.unavailable;
  const doughnut = groups.filter(([, { amount }]) => complete(amount) && amount.minor > 0n);
  const activeGoals = goals.filter(({ archived_at }) => !archived_at).slice(0, 4);
  const recent = rows.slice(-5).reverse();
  const colors = { income: "#22c55e", expense: "#f87171", net: "#a78bfa", balance: "#8b5cf6" };

  return (
    <>
      <PageHeader
        title={t("Overview", "Umumiy ko‘rinish", "Обзор")}
        description={t(
          "Your balances, spending, and savings in one place.",
          "Qoldiqlar, xarajatlar va jamg‘armalaringiz bir joyda.",
          "Балансы, расходы и накопления в одном месте.",
        )}
        actions={
          <Link
            href={
              accounts.some(({ archived_at }) => !archived_at) ? "/transactions?new=1" : "/accounts"
            }
            className={buttonVariants()}
          >
            <Plus size={17} aria-hidden="true" />
            {accounts.some(({ archived_at }) => !archived_at)
              ? t("Add transaction", "Tranzaksiya qo‘shish", "Добавить операцию")
              : t("Set up an account", "Hisob ochish", "Создать счёт")}
          </Link>
        }
      />
      <RangeFilters locale={locale} range={range} action="/dashboard" />

      {(missing || stale) && (
        <aside className="mt-4 grid gap-1 rounded-xl border border-amber-500/30 bg-amber-500/8 px-4 py-3 text-sm">
          {missing && (
            <p>
              {t(
                "Some totals need exchange rates. Original amounts are shown where available.",
                "Ayrim jamilar uchun valyuta kurslari kerak. Mavjud asl summalar ko‘rsatilgan.",
                "Для некоторых итогов нужны курсы валют. Доступные суммы показаны в исходной валюте.",
              )}
            </p>
          )}
          {stale && (
            <p>
              {t(
                "This view uses one or more exchange rates older than seven days at the valuation date.",
                "Ko‘rinishda baholash sanasiga nisbatan yetti kundan eski kurs ishlatilgan.",
                "В этом обзоре использованы курсы старше семи дней на дату оценки.",
              )}
            </p>
          )}
          <Link
            href="/settings#exchange-rates"
            className="w-fit text-primary underline underline-offset-3"
          >
            {t("Manage exchange rates", "Valyuta kurslarini boshqarish", "Управление курсами")}
          </Link>
        </aside>
      )}

      <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <Metric
          label={labels.balance}
          value={val(ending?.reporting)}
          detail={native(ending?.native)}
          icon={Wallet}
          featured
        />
        <Metric
          label={t("Total income", "Jami daromad", "Суммарный доход")}
          value={val(flow.income)}
          detail={complete(flow.income) ? undefined : native(flow.nativeIncome)}
          icon={ArrowDownLeft}
          tone="income"
        />
        <Metric
          label={t("Total expenses", "Jami xarajatlar", "Суммарные расходы")}
          value={val(flow.expense)}
          detail={complete(flow.expense) ? undefined : native(flow.nativeExpense)}
          icon={ArrowUpRight}
          tone="expense"
        />
        <Metric
          label={labels.net}
          value={netComplete ? fmt(flow.net) : "—"}
          icon={ArrowLeftRight}
        />
        <Metric
          label={t("Savings rate", "Jamg‘arish darajasi", "Норма сбережений")}
          value={percentage(flow.savingsRate)}
          icon={ChartNoAxesCombined}
        />
        <Metric
          label={t("Monthly budget usage", "Oylik byudjet sarfi", "Использование бюджета за месяц")}
          value={percentage(budgetPercentage)}
          detail={displayDate(locale, budgetMonth, { month: "long", year: "numeric" })}
          icon={Gauge}
        />
      </div>

      <div className="mt-5 grid min-w-0 gap-4 xl:grid-cols-2">
        <DashboardPanel
          title={t("Income vs Expenses", "Daromad va xarajatlar", "Доходы и расходы")}
        >
          <FinancialChart
            locale={locale}
            mode="bar"
            emptyText={labels.noChart}
            series={[
              { key: "income", label: labels.income, color: colors.income },
              { key: "expense", label: labels.expense, color: colors.expense },
            ]}
            points={
              entries.length === 0
                ? []
                : cashFlowBuckets(entries, range, grain).map((bucket) => ({
                    label: labelFor(bucket.key, grain),
                    values: {
                      income: chartValue(complete(bucket.income) ? bucket.income.minor : null),
                      expense: chartValue(complete(bucket.expense) ? bucket.expense.minor : null),
                    },
                    formatted: {
                      income: complete(bucket.income) ? val(bucket.income) : labels.unavailable,
                      expense: complete(bucket.expense) ? val(bucket.expense) : labels.unavailable,
                    },
                  }))
            }
          />
        </DashboardPanel>
        <DashboardPanel
          title={
            cashFlowGrain === "month"
              ? t("Monthly cash flow", "Oylik pul oqimi", "Денежный поток по месяцам")
              : t("Yearly cash flow", "Yillik pul oqimi", "Денежный поток по годам")
          }
        >
          <FinancialChart
            locale={locale}
            mode="area"
            emptyText={labels.noChart}
            series={[{ key: "net", label: labels.net, color: colors.net }]}
            points={
              entries.length === 0
                ? []
                : cashFlowBuckets(entries, range, cashFlowGrain).map((bucket) => {
                    const amount =
                      complete(bucket.income) && complete(bucket.expense)
                        ? bucket.income.minor - bucket.expense.minor
                        : null;
                    return {
                      label: labelFor(bucket.key, cashFlowGrain),
                      values: { net: chartValue(amount) },
                      formatted: { net: amount === null ? labels.unavailable : fmt(amount) },
                    };
                  })
            }
          />
        </DashboardPanel>
        <DashboardPanel
          title={t("Spending by category", "Toifalar bo‘yicha xarajatlar", "Расходы по категориям")}
        >
          <FinancialChart
            locale={locale}
            mode="donut"
            emptyText={noCategoryData}
            series={[{ key: "expense", label: labels.expense, color: colors.expense }]}
            points={doughnut.map(([id, { amount }]) => ({
              label: titleFor(id),
              values: { expense: chartValue(amount.minor) },
              formatted: { expense: fmt(amount.minor) },
              color: id ? byCategory.get(id)?.color : undefined,
            }))}
          />
        </DashboardPanel>
        <DashboardPanel title={t("Balance history", "Qoldiq tarixi", "История баланса")}>
          <FinancialChart
            locale={locale}
            mode="line"
            emptyText={t(
              "Add an account to track its balance.",
              "Qoldiqni kuzatish uchun hisob qo‘shing.",
              "Добавьте счёт, чтобы отслеживать баланс.",
            )}
            series={[{ key: "balance", label: labels.balance, color: colors.balance }]}
            points={
              accounts.length === 0
                ? []
                : balance.map(({ key, reporting }) => ({
                    label: labelFor(key, grain),
                    values: { balance: chartValue(complete(reporting) ? reporting.minor : null) },
                    formatted: {
                      balance: complete(reporting) ? val(reporting) : labels.unavailable,
                    },
                  }))
            }
          />
        </DashboardPanel>
      </div>

      <div className="mt-5 grid min-w-0 gap-4 xl:grid-cols-2">
        <DashboardPanel
          title={t("Recent transactions", "So‘nggi tranzaksiyalar", "Последние операции")}
          href="/transactions"
          linkLabel={labels.all}
        >
          {recent.length === 0 ? (
            <p className="muted text-sm">{labels.noChart}</p>
          ) : (
            <ul className="divide-y divide-border">
              {recent.map((row) => {
                const Icon =
                  row.kind === "income"
                    ? ArrowDownLeft
                    : row.kind === "expense"
                      ? ArrowUpRight
                      : ArrowLeftRight;
                return (
                  <li key={row.id} className="flex items-center gap-3 py-2.5">
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted text-primary">
                      <Icon size={16} aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium wrap-anywhere">{row.description}</p>
                      <time className="muted text-xs" dateTime={row.occurred_on}>
                        {displayDate(locale, row.occurred_on)}
                      </time>
                    </div>
                    <strong
                      className={
                        row.kind === "income"
                          ? "text-income text-xs"
                          : row.kind === "expense"
                            ? "text-expense text-xs"
                            : "text-xs"
                      }
                    >
                      {fmt(
                        BigInt(row.amount_minor) * (row.kind === "expense" ? -1n : 1n),
                        row.currency,
                      )}
                    </strong>
                  </li>
                );
              })}
            </ul>
          )}
        </DashboardPanel>
        <DashboardPanel
          title={t(
            "Top spending categories",
            "Eng katta xarajat toifalari",
            "Основные категории расходов",
          )}
          href="/analytics"
          linkLabel={labels.all}
        >
          {groups.length === 0 ? (
            <p className="muted text-sm">{labels.noChart}</p>
          ) : (
            <ul className="divide-y divide-border">
              {groups.slice(0, 5).map(([id, { amount, native: original }]) => (
                <li
                  key={id ?? "other"}
                  className="flex flex-wrap justify-between gap-2 py-2.5 text-sm"
                >
                  <Link
                    className="font-medium underline-offset-3 hover:underline"
                    href={
                      id
                        ? "/transactions?" +
                          new URLSearchParams({ category: id, from: range.from, to: range.to })
                        : "/transactions"
                    }
                  >
                    {titleFor(id)}
                  </Link>
                  <span className="muted">{complete(amount) ? val(amount) : native(original)}</span>
                </li>
              ))}
            </ul>
          )}
        </DashboardPanel>
        <DashboardPanel
          title={t("Active budgets", "Faol byudjetlar", "Активные бюджеты")}
          href="/budgets"
          linkLabel={labels.all}
        >
          {budgets.length === 0 ? (
            <p className="muted text-sm">
              {t(
                "No budgets for this month.",
                "Bu oy uchun byudjet yo‘q.",
                "На этот месяц бюджетов нет.",
              )}
            </p>
          ) : (
            <ul className="grid gap-4">
              {budgets.slice(0, 4).map((budget) => {
                const spent = BigInt(budget.spent_minor);
                const limit = BigInt(budget.limit_minor);
                return (
                  <li key={budget.id}>
                    <Progress
                      locale={locale}
                      current={spent}
                      target={limit}
                      label={titleFor(budget.category_id)}
                      tone={budgetLevel(spent, limit, budget.warning_percent)}
                    />
                    <p className="muted mt-1 text-xs">
                      {fmt(spent, budget.currency)} / {fmt(limit, budget.currency)}
                      {budget.unconverted_count > 0 && " · " + labels.unavailable}
                      {budget.stale_rate_count > 0 &&
                        " · " + t("Stale rates", "Eskirgan kurslar", "Устаревшие курсы")}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </DashboardPanel>
        <DashboardPanel
          title={t("Savings goals", "Jamg‘arma maqsadlari", "Цели накоплений")}
          href="/goals"
          linkLabel={labels.all}
        >
          {activeGoals.length === 0 ? (
            <p className="muted text-sm">
              {t(
                "No active savings goals.",
                "Faol jamg‘arma maqsadlari yo‘q.",
                "Активных целей накоплений нет.",
              )}
            </p>
          ) : (
            <ul className="grid gap-4">
              {activeGoals.map((goal) => (
                <li key={goal.id}>
                  <Progress
                    locale={locale}
                    current={BigInt(goal.saved_minor)}
                    target={BigInt(goal.target_minor)}
                    label={goal.name}
                  />
                  <p className="muted mt-1 text-xs">
                    {fmt(BigInt(goal.saved_minor), goal.currency)} /{" "}
                    {fmt(BigInt(goal.target_minor), goal.currency)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </DashboardPanel>
        <DashboardPanel
          title={t(
            "Upcoming recurring payments",
            "Yaqinlashayotgan takroriy to‘lovlar",
            "Предстоящие регулярные операции",
          )}
          href="/recurring"
          linkLabel={labels.all}
        >
          {upcoming.length === 0 ? (
            <p className="muted text-sm">
              {t(
                "Nothing scheduled in the next 30 days.",
                "Keyingi 30 kun uchun reja yo‘q.",
                "На ближайшие 30 дней ничего не запланировано.",
              )}
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {upcoming.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                >
                  <span className="min-w-0 wrap-anywhere">{item.description}</span>
                  <span className="muted text-xs">
                    {displayDate(locale, item.next_on)} ·{" "}
                    {fmt(BigInt(item.amount_minor), item.currency)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </DashboardPanel>
      </div>
    </>
  );
}
