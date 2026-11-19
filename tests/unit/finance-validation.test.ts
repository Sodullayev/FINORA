import { describe, expect, it } from "vitest";
import { fromMinorUnits, money, percent, toMinorUnits } from "@/features/finance/format";
import {
  accountSchema,
  dateSchema,
  positiveAmountSchema,
  tagsSchema,
  transactionSchema,
} from "@/features/finance/validation";
import { transactionFilters } from "@/features/finance/transaction-filters";
import { transactionPayload } from "@/features/finance/transaction-payload";
import type { Account } from "@/features/finance/model";

const account: Pick<Account, "id" | "currency"> = {
  id: "11111111-1111-4111-8111-111111111111",
  currency: "UZS",
};
const destination: Pick<Account, "id" | "currency"> = {
  id: "22222222-2222-4222-8222-222222222222",
  currency: "USD",
};
const transfer = {
  kind: "transfer",
  accountId: account.id,
  destinationId: destination.id,
  categoryId: "",
  amount: "130000.07",
  received: "10.99",
  description: "Cash exchanged",
  date: "2024-02-29",
  notes: "",
  tags: "bank, bank, travel",
};

describe("money and finance forms", () => {
  it("parses two decimal places in either common separator and applies the ledger bounds", () => {
    expect(toMinorUnits(" 132,07 ")).toBe(13207);
    expect(toMinorUnits("-0.02")).toBe(-2);
    expect(toMinorUnits("1000000000000.00")).toBe(100_000_000_000_000);
    for (const input of ["1000000000000.01", "0.001", "1e2", "1 600.00", "", "1,5.2"]) {
      expect(toMinorUnits(input)).toBeNull();
    }
    expect(positiveAmountSchema.safeParse("0").success).toBe(false);
    expect(
      accountSchema.safeParse({
        name: "Opening correction",
        kind: "cash",
        currency: "UZS",
        openingBalance: "-10.30",
      }).success,
    ).toBe(true);
  });

  it("formats cents and rounds progress consistently beyond the safe integer range", () => {
    expect(fromMinorUnits("-9007199254740993123")).toBe("-90071992547409931.23");
    expect(fromMinorUnits(-1n)).toBe("-0.01");
    expect(money("en", 9007199254740993123n, "USD")).toContain("90,071,992,547,409,931.23");
    expect(money("en", -1n, "USD")).toMatch(/-.*0\.01/);
    expect(percent(1n, 6n)).toBe(16.7);
    expect(percent(-1n, 6n)).toBe(-16.7);
    expect(percent(0n, 0n)).toBeNull();
  });

  it("checks transfer references and emits both exact posting amounts", () => {
    const valid = transactionSchema.parse(transfer);
    expect(transactionPayload(valid, account, destination)).toMatchObject({
      amount_minor: 13_000_007,
      currency: "UZS",
      destination_amount_minor: 1099,
      destination_currency: "USD",
      tags: ["bank", "travel"],
    });
    expect(transactionPayload(valid, account, { ...destination, currency: "UZS" })).toMatchObject({
      amount_minor: 13_000_007,
      destination_amount_minor: 13_000_007,
    });
    expect(transactionPayload({ ...valid, received: "" }, account, destination)).toBeNull();
    expect(transactionSchema.safeParse({ ...transfer, destinationId: account.id }).success).toBe(
      false,
    );
  });

  it("validates calendar dates, tag limits, and URL filter allowlists", () => {
    expect(dateSchema.safeParse("2024-02-29").success).toBe(true);
    expect(dateSchema.safeParse("2025-02-29").success).toBe(false);
    expect(dateSchema.safeParse("0000-01-01").success).toBe(false);
    expect(tagsSchema.safeParse("food, groceries").success).toBe(true);
    expect(tagsSchema.safeParse("a".repeat(37)).success).toBe(false);
    expect(
      transactionFilters({
        account: "unknown",
        category: [account.id],
        kind: "income",
        sort: "unknown",
        dir: "desc",
        page: "0",
        from: "2025-02-29",
      }),
    ).toMatchObject({
      account: "",
      category: "",
      kind: "income",
      sort: "occurred_on",
      page: 1,
      from: "",
    });
  });
});
