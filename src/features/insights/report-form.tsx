"use client";

import { Download, FileSpreadsheet } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { tr, type Locale } from "@/i18n/locales";
import { reportKinds, reportName, type ReportKind, type ReportUnit } from "./report-selection";

export function ReportForm({ locale, today }: { locale: Locale; today: string }) {
  const t = (en: string, uz: string, ru: string) => tr(locale, en, uz, ru);
  const [kind, setKind] = useState<ReportKind>("monthly");
  const [unit, setUnit] = useState<ReportUnit>("month");
  const [month, setMonth] = useState(today.slice(0, 7));
  const [year, setYear] = useState(today.slice(0, 4));
  const fixedUnit = kind === "monthly" || kind === "yearly";
  const selectedUnit = kind === "monthly" ? "month" : kind === "yearly" ? "year" : unit;

  return (
    <form action="/api/reports" method="get" className="panel grid gap-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="min-w-0">
          <label htmlFor="report-type" className="field-label">
            {t("Report type", "Hisobot turi", "Вид отчёта")}
          </label>
          <select
            id="report-type"
            name="kind"
            value={kind}
            onChange={(event) => setKind(event.target.value as ReportKind)}
            className="field"
          >
            {reportKinds.map((kind) => (
              <option key={kind} value={kind}>
                {reportName(locale, kind)}
              </option>
            ))}
          </select>
        </div>
        {!fixedUnit && (
          <div className="min-w-0">
            <label htmlFor="report-interval" className="field-label">
              {t("Period length", "Davr davomiyligi", "Длина периода")}
            </label>
            <select
              id="report-interval"
              name="unit"
              value={unit}
              onChange={(event) => setUnit(event.target.value as ReportUnit)}
              className="field"
            >
              <option value="month">{t("Month", "Oy", "Месяц")}</option>
              <option value="year">{t("Year", "Yil", "Год")}</option>
            </select>
          </div>
        )}
        {selectedUnit === "month" ? (
          <div className="min-w-0">
            <label htmlFor="report-month" className="field-label">
              {t("Month", "Oy", "Месяц")}
            </label>
            <input
              id="report-month"
              name="month"
              type="month"
              required
              min="0001-01"
              max="9999-12"
              className="field"
              value={month}
              onChange={(event) => setMonth(event.target.value)}
            />
          </div>
        ) : (
          <div className="min-w-0">
            <label htmlFor="report-year" className="field-label">
              {t("Year", "Yil", "Год")}
            </label>
            <input
              id="report-year"
              name="year"
              inputMode="numeric"
              pattern="[0-9]{4}"
              required
              maxLength={4}
              className="field"
              value={year}
              onChange={(event) => setYear(event.target.value)}
            />
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-3 border-t border-border pt-5">
        <Button type="submit" name="format" value="pdf">
          <Download size={17} aria-hidden="true" />
          {t("Download PDF", "PDF yuklab olish", "Скачать PDF")}
        </Button>
        <Button type="submit" name="format" value="csv" variant="outline">
          <FileSpreadsheet size={17} aria-hidden="true" />
          {t("Download CSV", "CSV yuklab olish", "Скачать CSV")}
        </Button>
      </div>
    </form>
  );
}
