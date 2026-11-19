import type { Account, Currency, TransactionRow } from "@/features/finance/model";
import { percent } from "@/features/finance/format";
import { bucketFor, dateBuckets, type DateRange, type Grain } from "./dates";
import { convertMinor, type ConvertedAmount, type RateLookup, type RateSnapshot } from "./rates";

export type LedgerRow = Omit<TransactionRow, "notes" | "tags"> & { fx_snapshot: RateSnapshot };
export type CashEntry = LedgerRow & { kind: "income" | "expense"; converted: ConvertedAmount };
export type AmountSummary = {
  minor: bigint;
  missing: number;
  stale: number;
  count: number;
};

export function amountSummary(): AmountSummary {
  return { minor: 0n, missing: 0, stale: 0, count: 0 };
}

export function addConverted(summary: AmountSummary, entry: ConvertedAmount) {
  summary.count++;
  if (entry.minor === null) summary.missing++;
  else summary.minor += entry.minor;
  if (entry.stale) summary.stale++;
}

export function complete(summary: AmountSummary) {
  return summary.missing === 0;
}

export function addNative(native: Map<Currency, bigint>, currency: Currency, minor: bigint) {
  native.set(currency, (native.get(currency) ?? 0n) + minor);
}

export function valueLedger(rows: LedgerRow[], base: Currency, rates: RateLookup): CashEntry[] {
  return rows.flatMap((row) =>
    row.kind === "transfer"
      ? []
      : [
          {
            ...row,
            kind: row.kind,
            converted: convertMinor(
              BigInt(row.amount_minor),
              row.currency,
              base,
              row.occurred_on,
              rates,
              row.fx_snapshot,
            ),
          },
        ],
  );
}

function blankCashFlow() {
  return {
    income: amountSummary(),
    expense: amountSummary(),
    nativeIncome: new Map<Currency, bigint>(),
    nativeExpense: new Map<Currency, bigint>(),
  };
}

type CashFlow = ReturnType<typeof blankCashFlow>;

function addCash(flow: CashFlow, entry: CashEntry) {
  addConverted(flow[entry.kind], entry.converted);
  addNative(
    entry.kind === "income" ? flow.nativeIncome : flow.nativeExpense,
    entry.currency,
    BigInt(entry.amount_minor),
  );
}

export function cashFlow(entries: CashEntry[]) {
  const flow = blankCashFlow();
  for (const entry of entries) addCash(flow, entry);
  const net = flow.income.minor - flow.expense.minor;
  return {
    ...flow,
    net,
    savingsRate:
      complete(flow.income) && complete(flow.expense) ? percent(net, flow.income.minor) : null,
  };
}

export function cashFlowBuckets(entries: CashEntry[], range: DateRange, grain: Grain) {
  const buckets = dateBuckets(range, grain).map(({ key, end }) => ({
    key,
    end,
    ...blankCashFlow(),
  }));
  const lookup = new Map(buckets.map((b) => [b.key, b]));
  for (const entry of entries) {
    if (entry.occurred_on < range.from || entry.occurred_on > range.to) continue;
    const bucket = lookup.get(bucketFor(entry.occurred_on, grain));
    if (bucket) addCash(bucket, entry);
  }
  return buckets;
}

export function expenseGroups(entries: CashEntry[]) {
  const groups = new Map<string | null, { amount: AmountSummary; native: Map<Currency, bigint> }>();
  for (const entry of entries) {
    if (entry.kind !== "expense") continue;
    const group = groups.get(entry.category_id) ?? { amount: amountSummary(), native: new Map() };
    addConverted(group.amount, entry.converted);
    addNative(group.native, entry.currency, BigInt(entry.amount_minor));
    groups.set(entry.category_id, group);
  }
  return [...groups].sort(([, a], [, b]) =>
    a.amount.minor > b.amount.minor
      ? -1
      : a.amount.minor < b.amount.minor
        ? 1
        : b.amount.count - a.amount.count,
  );
}

export function balanceHistory(
  accounts: Account[],
  opening: Map<string, bigint>,
  rows: LedgerRow[],
  range: DateRange,
  grain: Grain,
  base: Currency,
  rates: RateLookup,
) {
  const balance = new Map<Currency, bigint>();
  for (const account of accounts)
    addNative(
      balance,
      account.currency,
      opening.get(account.id) ?? BigInt(account.opening_balance_minor),
    );
  let cursor = 0;
  return dateBuckets(range, grain).map(({ key, end }) => {
    while (cursor < rows.length && rows[cursor].occurred_on <= end) {
      const row = rows[cursor++];
      const delta = BigInt(row.amount_minor) * (row.kind === "income" ? 1n : -1n);
      addNative(balance, row.currency, delta);
      if (
        row.kind === "transfer" &&
        row.destination_currency &&
        row.destination_amount_minor !== null
      ) {
        addNative(balance, row.destination_currency, BigInt(row.destination_amount_minor));
      }
    }
    const reporting = amountSummary();
    for (const [currency, minor] of balance)
      addConverted(reporting, convertMinor(minor, currency, base, end, rates));
    return { key, end, reporting, native: new Map(balance) };
  });
}
