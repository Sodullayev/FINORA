import { fromMinorUnits } from "@/features/finance/format";
import type { Report } from "./report-data";

const columns = [
  "record_type",
  "report_kind",
  "period_start",
  "period_end",
  "generated_at_utc",
  "type",
  "description",
  "entry_date",
  "account",
  "category",
  "currency",
  "amount",
  "reporting_currency",
  "reporting_amount",
  "destination_account",
  "destination_currency",
  "destination_amount",
  "budget_limit",
  "budget_remaining",
  "budget_percent",
  "exchange_rate",
  "rate_source",
  "rate_observed_at",
  "missing_rates",
  "stale_rates",
] as const;

function formulaSafe(value = "") {
  return /^[\s\u200B-\u200D\uFEFF]*[=+@-]/u.test(value) || /^[\t\r\n]/.test(value)
    ? "'" + value
    : value;
}

function csvCell(value: string | number | undefined) {
  return '"' + String(value ?? "").replaceAll('"', '""') + '"';
}

function minor(value: bigint | undefined) {
  return value === undefined ? undefined : fromMinorUnits(value);
}

export function renderReportCsv(report: Report) {
  const metadata = [report.kind, report.range.from, report.range.to, report.generatedAt];
  const rows = [
    [...columns],
    [
      "metadata",
      ...metadata,
      undefined,
      formulaSafe(report.title),
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      report.currency,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      report.missing,
      report.stale,
    ],
    ...report.rows.map((line) => [
      line.section,
      ...metadata,
      line.type,
      formulaSafe(line.label),
      line.date,
      formulaSafe(line.account),
      formulaSafe(line.category),
      line.currency,
      fromMinorUnits(line.amount),
      report.currency,
      minor(line.converted),
      formulaSafe(line.destinationAccount),
      line.destinationCurrency,
      minor(line.destinationAmount),
      minor(line.limit),
      minor(line.remaining),
      line.usage,
      line.quote?.rate,
      formulaSafe(line.quote?.source),
      line.quote?.observed_at,
      line.missing,
      line.stale,
    ]),
  ];
  return "\uFEFF" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
