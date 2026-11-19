import "server-only";
import { categoryName } from "@/features/finance/categories";
import { getAccounts, getCategories } from "@/features/finance/data";
import { percent } from "@/features/finance/format";
import { currencies, type Currency } from "@/features/finance/model";
import { getBudgetStatuses } from "@/features/plans/data";
import { budgetLevel } from "@/features/plans/progress";
import { tr, type Locale } from "@/i18n/locales";
import { addConverted, amountSummary, cashFlow, valueLedger } from "@/lib/finance/calculations";
import { monthStart } from "@/lib/finance/dates";
import { createRateLookup, type RateQuote } from "@/lib/finance/rates";
import type { getWorkspace } from "@/lib/supabase/server";
import { getLedger, getRates } from "./data";
import { reportName, type ReportSelection } from "./report-selection";

type ReportLine = {
  section: "summary" | "transaction" | "category" | "budget";
  type: string;
  label: string;
  date?: string;
  account?: string;
  category?: string;
  destinationAccount?: string;
  destinationCurrency?: Currency;
  destinationAmount?: bigint;
  currency: Currency;
  amount: bigint;
  converted?: bigint;
  limit?: bigint;
  remaining?: bigint;
  usage?: number;
  quote?: RateQuote;
  missing?: number;
  stale?: number;
};

export type Report = ReportSelection & {
  title: string;
  generatedAt: string;
  locale: Locale;
  currency: Currency;
  missing: number;
  stale: number;
  rows: ReportLine[];
};

export async function loadReport(
  { supabase, user, locale, profile }: Awaited<ReturnType<typeof getWorkspace>>,
  selection: ReportSelection,
): Promise<Report> {
  const { kind, range } = selection;
  const currency = profile.base_currency;
  const t = (en: string, uz: string, ru: string) => tr(locale, en, uz, ru);
  const flowsOnly = kind === "income" || kind === "expense";
  const showTransfers = kind === "monthly" || kind === "yearly";
  const [categories, accounts, ledger, rates, budgets] = await Promise.all([
    getCategories(supabase, user.id),
    showTransfers || flowsOnly ? getAccounts(supabase, user.id) : [],
    kind === "budget"
      ? []
      : getLedger(supabase, user.id, range, { includeTransfers: showTransfers }),
    kind === "budget" ? [] : getRates(supabase, user.id, range.to),
    kind === "budget"
      ? getBudgetStatuses(supabase, user.id, monthStart(range.from), monthStart(range.to))
      : [],
  ]);
  const labelById = new Map(categories.map((item) => [item.id, categoryName(locale, item)]));
  const accountById = new Map(accounts.map((item) => [item.id, item.name]));
  const letters = {
    income: t("Income", "Daromad", "Доход"),
    expense: t("Expenses", "Xarajatlar", "Расходы"),
    net: t("Net cash flow", "Sof pul oqimi", "Чистый денежный поток"),
    transfer: t("Transfer", "O‘tkazma", "Перевод"),
    uncategorized: t("Uncategorized", "Toifasiz", "Без категории"),
  };
  const entries = valueLedger(
    flowsOnly ? ledger.filter((row) => row.kind === kind) : ledger,
    currency,
    createRateLookup(rates),
  );
  const flows = cashFlow(entries);
  const rows: ReportLine[] = [];
  const includeIncome = kind !== "expense";
  const includeExpenses = kind !== "income";

  if (kind !== "budget") {
    for (const native of currencies) {
      if (!flows.nativeIncome.has(native) && !flows.nativeExpense.has(native)) continue;
      const earned = flows.nativeIncome.get(native) ?? 0n;
      const spent = flows.nativeExpense.get(native) ?? 0n;
      if (includeIncome)
        rows.push({
          section: "summary",
          type: "income",
          label: letters.income,
          currency: native,
          amount: earned,
        });
      if (includeExpenses)
        rows.push({
          section: "summary",
          type: "expense",
          label: letters.expense,
          currency: native,
          amount: spent,
        });
      if (!flowsOnly)
        rows.push({
          section: "summary",
          type: "net",
          label: letters.net,
          currency: native,
          amount: earned - spent,
        });
    }
    if (entries.length > 0) {
      const appendReporting = (
        type: "income" | "expense" | "net",
        amount: bigint,
        missing: number,
        stale: number,
      ) => {
        rows.push({
          section: "summary",
          type: "reporting_" + type,
          label: t(
            "Reporting " + letters[type].toLowerCase(),
            letters[type] + " (hisobot)",
            letters[type] + " (отчёт)",
          ),
          currency,
          amount,
          missing,
          stale,
        });
      };
      if (includeIncome)
        appendReporting("income", flows.income.minor, flows.income.missing, flows.income.stale);
      if (includeExpenses)
        appendReporting("expense", flows.expense.minor, flows.expense.missing, flows.expense.stale);
      if (!flowsOnly)
        appendReporting(
          "net",
          flows.net,
          flows.income.missing + flows.expense.missing,
          flows.income.stale + flows.expense.stale,
        );
    }
  }

  if (kind === "category") {
    const groups = new Map<
      string,
      {
        label: string;
        currency: Currency;
        kind: "income" | "expense";
        native: bigint;
        value: ReturnType<typeof amountSummary>;
      }
    >();
    for (const row of entries) {
      const key = row.kind + ":" + row.currency + ":" + row.category_id;
      const group = groups.get(key) ?? {
        label: (row.category_id && labelById.get(row.category_id)) || letters.uncategorized,
        currency: row.currency,
        kind: row.kind,
        native: 0n,
        value: amountSummary(),
      };
      group.native += BigInt(row.amount_minor);
      addConverted(group.value, row.converted);
      groups.set(key, group);
    }
    for (const { label, currency, kind: type, native, value } of groups.values()) {
      rows.push({
        section: "category",
        type,
        label,
        category: label,
        currency,
        amount: native,
        converted: value.count > value.missing ? value.minor : undefined,
        missing: value.missing,
        stale: value.stale,
      });
    }
  }

  if (kind === "budget") {
    for (const budget of budgets) {
      const amount = BigInt(budget.spent_minor);
      const limit = BigInt(budget.limit_minor);
      const label = labelById.get(budget.category_id) ?? letters.uncategorized;
      rows.push({
        section: "budget",
        type: budgetLevel(amount, limit, budget.warning_percent),
        label,
        date: budget.month,
        category: label,
        currency: budget.currency,
        amount,
        limit,
        remaining: limit - amount,
        usage: percent(amount, limit) ?? undefined,
        missing: budget.unconverted_count,
        stale: budget.stale_rate_count,
      });
    }
  }

  if (showTransfers || flowsOnly) {
    const valued = new Map(entries.map((entry) => [entry.id, entry.converted]));
    for (const row of ledger) {
      if (flowsOnly && row.kind !== kind) continue;
      const valuation = valued.get(row.id);
      rows.push({
        section: "transaction",
        type: row.kind,
        label: row.description,
        date: row.occurred_on,
        account: accountById.get(row.account_id),
        category: row.category_id ? labelById.get(row.category_id) : undefined,
        currency: row.currency,
        amount: BigInt(row.amount_minor),
        destinationAccount: row.destination_account_id
          ? accountById.get(row.destination_account_id)
          : undefined,
        destinationCurrency: row.destination_currency ?? undefined,
        destinationAmount:
          row.destination_amount_minor === null ? undefined : BigInt(row.destination_amount_minor),
        converted: valuation?.minor ?? undefined,
        quote: valuation?.quote,
        missing: valuation?.minor === null ? 1 : undefined,
        stale: valuation?.stale ? 1 : undefined,
      });
    }
  }

  return {
    ...selection,
    title: reportName(locale, kind),
    generatedAt: new Date().toISOString(),
    locale,
    currency,
    missing:
      flows.income.missing +
      flows.expense.missing +
      (kind === "budget" ? budgets.reduce((total, b) => total + b.unconverted_count, 0) : 0),
    stale:
      flows.income.stale +
      flows.expense.stale +
      (kind === "budget" ? budgets.reduce((total, b) => total + b.stale_rate_count, 0) : 0),
    rows,
  };
}

export type { ReportLine };
