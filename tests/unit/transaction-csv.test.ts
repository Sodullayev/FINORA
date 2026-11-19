import { describe, expect, it } from "vitest";
import type { Account, Category, TransactionRow } from "@/features/finance/model";
import {
  CsvInputError,
  exportedTransactionIds,
  parseTransactionCsv,
  prepareCsvTransactions,
  transactionCsvHeader,
  transactionCsvLine,
} from "@/features/finance/transaction-csv";

const account: Account = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Travel cash",
  kind: "cash",
  currency: "UZS",
  opening_balance_minor: 0,
  archived_at: null,
};
const travel: Category = {
  id: "22222222-2222-4222-8222-222222222222",
  name: "Transportation",
  kind: "expense",
  icon: "car",
  color: "#8b5cf6",
  default_key: "transportation",
  archived_at: null,
};
const header = "date,type,account,amount,description,currency,category";
const row = '2026-11-17,expense,Travel cash,25.00,"Ride, airport",UZS,Transportation';

describe("transaction CSV", () => {
  it("reads quoted cells and derives the same import key for normalized matching entries", () => {
    const data = parseTransactionCsv(header + "\r\n" + row + "\r\n" + row.replace("25.00", "25"));
    const prepared = prepareCsvTransactions(data, [account], [travel], "en", new Set());
    expect(prepared[0]).toMatchObject({
      account_id: account.id,
      category_id: travel.id,
      amount_minor: 2500,
      description: "Ride, airport",
      kind: "expense",
    });
    expect(prepared[1].import_key).toBe(prepared[0].import_key);
  });

  it("reports malformed rows, ambiguous account names, and unsupported headers", () => {
    expect(() => parseTransactionCsv(header + "\n" + row + ",extra")).toThrow(CsvInputError);
    expect(() => parseTransactionCsv(header + ",currency\n" + row + ",UZS")).toThrow(CsvInputError);
    expect(() => parseTransactionCsv(header + ",unknown\n" + row + ",value")).toThrow(
      CsvInputError,
    );
    const ambiguous = { ...account, id: "33333333-3333-4333-8333-333333333333" };
    const parsed = parseTransactionCsv(header + "\n" + row);
    expect(() =>
      prepareCsvTransactions(parsed, [account, ambiguous], [travel], "en", new Set()),
    ).toThrow(CsvInputError);
    expect(() =>
      prepareCsvTransactions(
        parsed,
        [{ ...account, archived_at: "2026-11-16" }],
        [travel],
        "en",
        new Set(),
      ),
    ).toThrow(CsvInputError);
  });

  it("protects export text for spreadsheet consumers and preserves it when re-imported", () => {
    const transaction: TransactionRow = {
      id: "44444444-4444-4444-8444-444444444444",
      account_id: account.id,
      destination_account_id: null,
      amount_minor: 2501,
      category_id: travel.id,
      currency: "UZS",
      destination_currency: null,
      destination_amount_minor: null,
      kind: "expense",
      occurred_on: "2026-11-17",
      description: "+Manual adjustment",
      notes: "'Keep this quote' and a \"quoted phrase\"",
      tags: ["rides", "outgoing, with comma"],
    };
    const file =
      transactionCsvHeader() +
      transactionCsvLine(
        transaction,
        new Map([[account.id, account.name]]),
        new Map([[travel.id, travel.name]]),
      );
    expect(file).toContain('"\t+Manual adjustment"');
    const decoded = parseTransactionCsv(file);
    expect(exportedTransactionIds(decoded)).toEqual([transaction.id]);
    expect(prepareCsvTransactions(decoded, [account], [travel], "en", new Set())[0]).toMatchObject({
      description: transaction.description,
      notes: transaction.notes,
      tags: transaction.tags,
      amount_minor: 2501,
    });
    expect(prepareCsvTransactions(decoded, [], [], "en", new Set([transaction.id]))).toEqual([]);
  });
});
