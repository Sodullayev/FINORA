import { describe, expect, it } from "vitest";
import { money, percent, toMinorUnits } from "@/features/finance/format";
import type { Account } from "@/features/finance/model";
import { budgetLevel } from "@/features/plans/progress";
import {
  balanceHistory,
  cashFlow,
  cashFlowBuckets,
  expenseGroups,
  type LedgerRow,
  valueLedger,
} from "@/lib/finance/calculations";
import { dateBuckets, precedingRange, resolveRange } from "@/lib/finance/dates";
import { convertMinor, createRateLookup, divideRound, type RateRow } from "@/lib/finance/rates";

function rate(overrides: Partial<RateRow> = {}): RateRow {
  return {
    id: "a",
    base_currency: "USD",
    quote_currency: "UZS",
    rate: "12000",
    source: "manual",
    observed_at: "2025-01-18T04:00:00Z",
    created_at: "2025-01-18T04:00:00Z",
    ...overrides,
  };
}

function transaction(overrides: Partial<LedgerRow> = {}): LedgerRow {
  return {
    id: "tx",
    kind: "income",
    account_id: "cash",
    destination_account_id: null,
    category_id: "salary",
    currency: "UZS",
    amount_minor: 12000,
    destination_currency: null,
    destination_amount_minor: null,
    description: "Entry",
    occurred_on: "2025-01-18",
    fx_snapshot: {},
    ...overrides,
  };
}

describe("currency conversion", () => {
  it("rounds half a reporting minor unit away from zero", () => {
    const lookup = createRateLookup([rate({ rate: "0.5" })]);
    expect(divideRound(5n, 2n)).toBe(3n);
    expect(divideRound(-5n, 2n)).toBe(-3n);
    expect(convertMinor(1n, "USD", "UZS", "2025-01-18", lookup).minor).toBe(1n);
    expect(convertMinor(-1n, "USD", "UZS", "2025-01-18", lookup).minor).toBe(-1n);
    expect(() => divideRound(1n, 0n)).toThrow(RangeError);
  });

  it("uses dated inverse and cross quotes and preserves their observation time", () => {
    const lookup = createRateLookup([
      rate({ id: "usd" }),
      rate({ id: "eur", base_currency: "EUR", rate: "15000", observed_at: "2025-01-19T00:00:00Z" }),
    ]);
    expect(convertMinor(100n, "USD", "EUR", "2025-01-18", lookup).minor).toBeNull();
    const converted = convertMinor(100n, "USD", "EUR", "2025-01-19", lookup);
    expect(converted.minor).toBe(80n);
    expect(converted.quote?.observed_at).toBe("2025-01-18T04:00:00Z");
    expect(convertMinor(1200000n, "UZS", "USD", "2025-01-19", lookup).minor).toBe(100n);
  });

  it("prefers the direct quote on ties and honors the full UTC transaction day", () => {
    const lookup = createRateLookup([
      rate({ id: "direct", rate: "20", observed_at: "2025-01-18T23:59:59.999999Z" }),
      rate({
        id: "inverse",
        base_currency: "UZS",
        quote_currency: "USD",
        rate: "0.04",
        observed_at: "2025-01-18T23:59:59.999999Z",
      }),
      rate({ id: "tomorrow", rate: "30", observed_at: "2025-01-19T00:00:00Z" }),
    ]);
    expect(convertMinor(100n, "USD", "UZS", "2025-01-18", lookup).minor).toBe(2000n);
    expect(convertMinor(100n, "USD", "UZS", "2025-01-19", lookup).minor).toBe(3000n);
  });

  it("preserves historical snapshots and distinguishes old, missing, and same-currency values", () => {
    const lookup = createRateLookup([rate({ rate: "25" })]);
    const frozen = { rate: "20", source: "manual", observed_at: "2025-01-05T00:00:00Z" };
    expect(convertMinor(100n, "USD", "UZS", "2025-01-18", lookup, { UZS: frozen })).toEqual({
      minor: 2000n,
      stale: true,
      quote: frozen,
    });
    expect(convertMinor(100n, "EUR", "UZS", "2025-01-18", lookup)).toEqual({
      minor: null,
      stale: false,
    });
    expect(convertMinor(100n, "EUR", "EUR", "2025-01-18", lookup)).toEqual({
      minor: 100n,
      stale: false,
    });
    expect(convertMinor(0n, "EUR", "UZS", "2025-01-18", lookup)).toEqual({
      minor: 0n,
      stale: false,
    });
  });
});

describe("ledger totals", () => {
  it("calculates signed net and savings rate without double-counting transfers", () => {
    const entries = valueLedger(
      [
        transaction(),
        transaction({ id: "food", kind: "expense", category_id: "food", amount_minor: 15000 }),
        transaction({ id: "transfer", kind: "transfer", category_id: null, amount_minor: 9000 }),
      ],
      "UZS",
      createRateLookup([]),
    );

    const values = cashFlow(entries);
    expect(values.income.minor).toBe(12000n);
    expect(values.expense.minor).toBe(15000n);
    expect(values.net).toBe(-3000n);
    expect(values.savingsRate).toBe(-25);
    expect(cashFlow(entries.filter(({ kind }) => kind === "expense")).savingsRate).toBeNull();
    expect(expenseGroups(entries)[0][0]).toBe("food");
  });

  it("preserves native amounts and exposes incomplete reporting totals", () => {
    const entries = valueLedger(
      [
        transaction(),
        transaction({ id: "foreign", kind: "expense", currency: "USD", amount_minor: 15000 }),
      ],
      "UZS",
      createRateLookup([]),
    );

    const summary = cashFlow(entries);
    expect(summary.expense).toEqual({ count: 1, minor: 0n, missing: 1, stale: 0 });
    expect(summary.nativeExpense.get("USD")).toBe(15000n);
    expect(summary.savingsRate).toBeNull();
    expect(
      cashFlowBuckets(entries, { from: "2025-01-18", to: "2025-01-19" }, "day").map(
        ({ income }) => income.minor,
      ),
    ).toEqual([12000n, 0n]);
  });

  it("keeps entries outside a partial month out of the monthly bucket", () => {
    const entries = valueLedger(
      [
        transaction({ occurred_on: "2025-01-17" }),
        transaction({ id: "in-range", occurred_on: "2025-01-18" }),
        transaction({ id: "after", occurred_on: "2025-01-20" }),
      ],
      "UZS",
      createRateLookup([]),
    );
    const buckets = cashFlowBuckets(entries, { from: "2025-01-18", to: "2025-01-19" }, "month");
    expect(buckets[0].income.minor).toBe(12000n);
  });

  it("applies both transfer legs and values the resulting holdings at each date", () => {
    const accounts: Account[] = [
      {
        id: "cash",
        name: "Cash",
        currency: "UZS",
        kind: "cash",
        opening_balance_minor: 10000,
        archived_at: null,
      },
      {
        id: "usd",
        name: "USD",
        currency: "USD",
        kind: "bank",
        opening_balance_minor: 0,
        archived_at: null,
      },
    ];
    const lookup = createRateLookup([rate({ rate: "100", observed_at: "2025-01-19T00:00:00Z" })]);
    const rows = [
      transaction({
        kind: "transfer",
        category_id: null,
        amount_minor: 2000,
        destination_account_id: "usd",
        destination_currency: "USD",
        destination_amount_minor: 300,
      }),
    ];
    const history = balanceHistory(
      accounts,
      new Map([
        ["cash", 10000n],
        ["usd", 0n],
      ]),
      rows,
      { from: "2025-01-18", to: "2025-01-19" },
      "day",
      "UZS",
      lookup,
    );

    expect(history[0].native).toEqual(
      new Map([
        ["UZS", 8000n],
        ["USD", 300n],
      ]),
    );
    expect(history[0].reporting.missing).toBe(1);
    expect(history[1].reporting.minor).toBe(38000n);
    expect(history[1].reporting.missing).toBe(0);
  });

  it("uses exact warning thresholds and safely displays large financial amounts", () => {
    expect(budgetLevel(799n, 1000n, 80)).toBe("normal");
    expect(budgetLevel(800n, 1000n, 80)).toBe("warning");
    expect(budgetLevel(1001n, 1000n, 80)).toBe("over");
    expect(percent(899999999999999999n, 1000000000000000000n)).toBe(90);
    expect(money("en", 900719925474099301n, "USD")).toContain("9,007,199,254,740,993.01");
    expect(toMinorUnits("12,30")).toBe(1230);
    expect(toMinorUnits("1e2")).toBeNull();
    expect(toMinorUnits("0.123")).toBeNull();
  });
});

describe("reporting calendar", () => {
  it("handles leap months, week starts, and year boundaries", () => {
    expect(resolveRange({ range: "last-month" }, "2024-03-02")).toMatchObject({
      from: "2024-02-01",
      to: "2024-02-29",
    });
    expect(resolveRange({ range: "week" }, "2026-01-01")).toMatchObject({
      from: "2025-12-29",
      to: "2026-01-01",
    });
    expect(resolveRange({ range: "six-months" }, "2026-01-01")).toMatchObject({
      from: "2025-08-01",
      to: "2026-01-01",
    });
  });

  it("rejects invalid dates and clamps leap-day comparison dates", () => {
    expect(
      resolveRange({ range: "custom", from: "2025-02-29", to: "2025-03-01" }, "2025-03-12"),
    ).toMatchObject({ invalid: true, from: "2025-03-01", to: "2025-03-12" });
    expect(precedingRange({ from: "2024-02-29", to: "2024-03-02" }, "year")).toEqual({
      from: "2023-02-28",
      to: "2023-03-02",
    });
    expect(dateBuckets({ from: "2024-01-30", to: "2024-02-03" }, "month")).toEqual([
      { key: "2024-01-01", end: "2024-01-31" },
      { key: "2024-02-01", end: "2024-02-03" },
    ]);
  });
});
