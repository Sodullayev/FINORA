import { parse } from "csv-parse/sync";
import { describe, expect, it } from "vitest";
import { renderReportCsv } from "@/features/insights/report-csv";
import type { Report } from "@/features/insights/report-data";
import { parseReportSelection, reportKinds } from "@/features/insights/report-selection";

describe("report selections", () => {
  const today = "2024-02-07";
  it("sets the correct calendar boundaries for all report kinds", () => {
    for (const kind of reportKinds) {
      const params = new URLSearchParams({ kind });
      expect(parseReportSelection(params, today)).toEqual({
        kind,
        range:
          kind === "yearly"
            ? { from: "2024-01-01", to: "2024-12-31" }
            : { from: "2024-02-01", to: "2024-02-29" },
      });
    }
    expect(
      parseReportSelection(
        new URLSearchParams({ kind: "budget", unit: "year", year: "2020" }),
        today,
      )?.range,
    ).toEqual({ from: "2020-01-01", to: "2020-12-31" });
  });

  it("rejects invalid report kinds, dates and intervals", () => {
    for (const query of [
      "kind=other",
      "kind=monthly&month=2024-13",
      "kind=yearly&year=0000",
      "kind=category&unit=week",
    ]) {
      expect(parseReportSelection(new URLSearchParams(query), today)).toBeNull();
    }
  });
});

describe("report CSV", () => {
  it("retains exact money and export metadata while escaping text cells", () => {
    const report: Report = {
      kind: "expense",
      title: "Expense report",
      range: { from: "2025-01-01", to: "2025-01-31" },
      generatedAt: "2025-02-01T00:00:00Z",
      locale: "en",
      currency: "UZS",
      missing: 0,
      stale: 1,
      rows: [
        {
          section: "transaction",
          type: "expense",
          label: ' =invoice, "sample"',
          date: "2025-01-28",
          account: "+old name",
          currency: "USD",
          amount: 900719925474099301n,
          converted: 101n,
          quote: { rate: "0.5", source: "manual", observed_at: "2025-01-01T00:00:00Z" },
          stale: 1,
        },
        {
          section: "summary",
          type: "reporting_net",
          label: "Net cash flow",
          currency: "UZS",
          amount: -12n,
        },
      ],
    };
    const csv = renderReportCsv(report);
    const [metadata, expense, net] = parse(csv, { bom: true, columns: true }) as Record<
      string,
      string
    >[];

    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(metadata).toMatchObject({
      record_type: "metadata",
      period_start: "2025-01-01",
      period_end: "2025-01-31",
      generated_at_utc: "2025-02-01T00:00:00Z",
      reporting_currency: "UZS",
      missing_rates: "0",
      stale_rates: "1",
    });
    expect(expense).toMatchObject({
      description: '\' =invoice, "sample"',
      account: "'+old name",
      currency: "USD",
      amount: "9007199254740993.01",
      reporting_amount: "1.01",
      exchange_rate: "0.5",
      rate_source: "manual",
      rate_observed_at: "2025-01-01T00:00:00Z",
    });
    expect(net.amount).toBe("-0.12");
  });
});
