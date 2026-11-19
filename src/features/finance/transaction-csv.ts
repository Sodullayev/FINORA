import { createHash } from "node:crypto";
import { parse } from "csv-parse/sync";
import { z } from "zod";
import type { Locale } from "@/i18n/locales";
import { categoryName } from "./categories";
import { fromMinorUnits, toMinorUnits } from "./format";
import type { Account, Category, TransactionRow } from "./model";
import { transactionPayload, type TransactionPayload } from "./transaction-payload";
import { transactionSchema } from "./validation";

export const csvColumns = [
  "date",
  "type",
  "account",
  "amount",
  "description",
  "currency",
  "category",
  "notes",
  "tags",
  "destination_account",
  "destination_currency",
  "received_amount",
  "id",
  "finora_version",
] as const;
const requiredColumns = csvColumns.slice(0, 5);
const supportedColumns = new Set<string>(csvColumns);
const tagList = z.array(z.string().trim().min(1).max(36)).max(20);
const idSchema = z.uuid();

export const csvByteLimit = 256 * 1024;
export const csvRowLimit = 500;

type CsvRow = Partial<Record<(typeof csvColumns)[number], string>>;
type ParsedRow = { row: CsvRow; number: number };

export class CsvInputError extends Error {
  constructor(
    readonly kind: "format" | "headers" | "limits" | "row",
    readonly rowNumber?: number,
  ) {
    super(kind);
  }
}

export function parseTransactionCsv(input: string): ParsedRow[] {
  let rows: string[][];
  try {
    rows = parse(input, { bom: true, max_record_size: 16_384, skip_empty_lines: true });
  } catch {
    throw new CsvInputError("format");
  }
  const [header, ...data] = rows;
  const fields = header?.map((column) => column.trim().toLowerCase());
  if (
    !fields ||
    new Set(fields).size !== fields.length ||
    !requiredColumns.every((key) => fields.includes(key)) ||
    fields.some((key) => !supportedColumns.has(key))
  ) {
    throw new CsvInputError("headers");
  }
  if (!data.length || data.length > csvRowLimit) throw new CsvInputError("limits");
  return data.map((record, index) => ({
    row: Object.fromEntries(fields.map((key, column) => [key, record[column]])),
    number: index + 2,
  }));
}

const normalizedName = (name: string) => name.trim().normalize("NFC").toLowerCase();
const unprotect = (value: string, owned: boolean) =>
  owned && value.startsWith("\t") ? value.slice(1) : value;

export function exportedTransactionIds(rows: ParsedRow[]) {
  return [
    ...new Set(
      rows.flatMap(({ row }) =>
        row.finora_version === "1" && idSchema.safeParse(row.id).success ? [row.id!] : [],
      ),
    ),
  ];
}

export function prepareCsvTransactions(
  rows: ParsedRow[],
  accounts: Account[],
  categories: Category[],
  locale: Locale,
  existingIds: Set<string>,
) {
  const output: Array<TransactionPayload & { import_key: string }> = [];
  const availableAccounts = accounts.filter((item) => !item.archived_at);
  const availableCategories = categories.filter((item) => !item.archived_at);
  function accountFor(name: string, currency: string) {
    const eligible = availableAccounts.filter((item) => !currency || item.currency === currency);
    const matchById = eligible.find((item) => item.id === name.trim());
    if (matchById) return matchById;
    const matches = eligible.filter((item) => normalizedName(item.name) === normalizedName(name));
    return matches.length === 1 ? matches[0] : undefined;
  }

  for (const { row, number } of rows) {
    const ownedExport = row.finora_version === "1";
    if (ownedExport && row.id && existingIds.has(row.id)) continue;
    const name = (key: keyof CsvRow) => unprotect(row[key] ?? "", ownedExport);
    const source = accountFor(name("account"), name("currency").trim().toUpperCase());
    const kind = name("type").trim().toLowerCase();
    const transfer = kind === "transfer";
    const category = name("category").trim();
    const destinationName = name("destination_account").trim();
    const destinationCurrency = name("destination_currency").trim().toUpperCase();
    const received = name("received_amount").trim();
    const destination = transfer ? accountFor(destinationName, destinationCurrency) : undefined;
    if (
      !source ||
      (transfer && (!destination || category)) ||
      (!transfer && (destinationName || destinationCurrency || received))
    )
      throw new CsvInputError("row", number);
    if (
      transfer &&
      destination?.currency === source.currency &&
      received &&
      toMinorUnits(received) !== toMinorUnits(name("amount"))
    )
      throw new CsvInputError("row", number);

    let categoryId = "";
    if (category) {
      const chosen = availableCategories.filter(
        (item) =>
          item.kind === kind &&
          (item.id === category ||
            [item.name, categoryName(locale, item)].some(
              (label) => normalizedName(label) === normalizedName(category),
            )),
      );
      if (chosen.length !== 1) throw new CsvInputError("row", number);
      categoryId = chosen[0].id;
    }

    let tags: string[] | undefined;
    if (ownedExport && name("tags")) {
      try {
        tags = tagList.parse(JSON.parse(name("tags")));
      } catch {
        throw new CsvInputError("row", number);
      }
    }
    const checked = transactionSchema.safeParse({
      kind,
      accountId: source.id,
      destinationId: destination?.id ?? "",
      categoryId,
      amount: name("amount"),
      received,
      description: name("description"),
      date: name("date").trim(),
      notes: name("notes"),
      tags: tags ? "" : name("tags"),
    });
    if (!checked.success) throw new CsvInputError("row", number);
    const base = transactionPayload(checked.data, source, destination);
    if (!base) throw new CsvInputError("row", number);
    const result = tags ? { ...base, tags } : base;
    const importKey = createHash("sha256").update(JSON.stringify(result)).digest("hex");
    output.push({ ...result, import_key: importKey });
  }
  return output;
}

function protect(text: string) {
  const normalized = text.normalize("NFKC");
  return /^\s*[=+@-]|^[\t\r\n]/u.test(normalized) ? "\t" + text : text;
}

function csvLine(values: readonly string[]) {
  return values.map((value) => '"' + protect(value).replaceAll('"', '""') + '"').join(",") + "\r\n";
}

export function transactionCsvHeader() {
  return "\ufeff" + csvLine(csvColumns);
}

export function transactionCsvLine(
  item: TransactionRow,
  accounts: Map<string, string>,
  categories: Map<string, string>,
) {
  return csvLine([
    item.occurred_on,
    item.kind,
    accounts.get(item.account_id) ?? item.account_id,
    fromMinorUnits(item.amount_minor),
    item.description,
    item.currency,
    item.category_id ? (categories.get(item.category_id) ?? item.category_id) : "",
    item.notes ?? "",
    JSON.stringify(item.tags),
    item.destination_account_id
      ? (accounts.get(item.destination_account_id) ?? item.destination_account_id)
      : "",
    item.destination_currency ?? "",
    item.destination_amount_minor !== null ? fromMinorUnits(item.destination_amount_minor) : "",
    item.id,
    "1",
  ]);
}
