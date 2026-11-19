import "server-only";
import path from "node:path";
import PDFDocument from "pdfkit";
import { displayDate, money } from "@/features/finance/format";
import { intlLocale, tr } from "@/i18n/locales";
import type { Report, ReportLine } from "./report-data";

export function renderReportPdf(report: Report) {
  const folder = path.join(process.cwd(), "src", "features", "insights", "fonts");
  const regular = path.join(folder, "NotoSans-Regular.ttf");
  const bold = path.join(folder, "NotoSans-Bold.ttf");
  const { locale, currency, generatedAt, range, rows, missing, stale } = report;
  const t = (en: string, uz: string, ru: string) => tr(locale, en, uz, ru);
  const doc = new PDFDocument({
    size: "A4",
    margin: 42,
    font: regular,
    lang: intlLocale(locale),
    info: { Title: report.title, Author: "FINORA", CreationDate: new Date(generatedAt) },
  });
  const chunks: Buffer[] = [];
  const bytes = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (data: Buffer) => chunks.push(data));
    doc.once("error", reject);
    doc.once("end", () => resolve(Buffer.concat(chunks)));
  });

  const purple = "#6740c5";
  const dark = "#101827";
  const muted = "#48546b";
  const border = "#d9dfeb";
  const amount = (value: bigint) => money(locale, value, currency);
  const date = (value: string) => displayDate(locale, value);
  const sectionLabels: Record<ReportLine["section"], string> = {
    summary: t("Totals", "Jami", "Итоги"),
    transaction: t("Transactions", "Tranzaksiyalar", "Операции"),
    category: t("Category breakdown", "Toifalar bo‘yicha", "По категориям"),
    budget: t("Monthly budgets", "Oylik byudjetlar", "Месячные бюджеты"),
  };
  const entryLabels: Record<string, string> = {
    income: t("Income", "Daromad", "Доход"),
    expense: t("Expense", "Xarajat", "Расход"),
    transfer: t("Transfer", "O‘tkazma", "Перевод"),
    warning: t("Warning threshold reached", "Ogohlantirish chegarasiga yetdi", "Достигнут порог"),
    over: t("Exceeded", "Limitdan oshdi", "Превышен"),
  };

  doc.registerFont("Body", regular);
  doc.registerFont("Heading", bold);
  doc.font("Heading").fontSize(12).fillColor(purple).text("FINORA", { characterSpacing: 2 });
  doc.moveDown(0.6).fontSize(26).fillColor(dark).text(report.title);
  doc
    .moveDown(0.3)
    .font("Body")
    .fontSize(10)
    .fillColor(muted)
    .text(date(range.from) + " – " + date(range.to))
    .text(t("Reporting currency", "Hisobot valyutasi", "Валюта отчёта") + " · " + currency)
    .text(t("Generated (UTC)", "Yaratildi (UTC)", "Сформирован (UTC)") + " · " + generatedAt)
    .moveDown(1.2);

  if (missing) {
    doc
      .font("Body")
      .fontSize(9)
      .fillColor(muted)
      .text(
        t(
          "Some exchange rates are missing. Converted figures include entries with an available rate.",
          "Ayrim kurslar yetishmaydi. Konvertatsiya qilingan summalarga kursi mavjud yozuvlar kiritildi.",
          "Некоторые курсы отсутствуют. Пересчитанные суммы включают операции с доступным курсом.",
        ),
      )
      .moveDown(0.6);
  }
  if (stale) {
    doc
      .font("Body")
      .fontSize(9)
      .fillColor(muted)
      .text(
        t(
          "Some conversions use rates over seven days old at the date of valuation.",
          "Ayrim konvertatsiyalarda baholash sanasidan yetti kundan eski kurslar ishlatilgan.",
          "Некоторые операции пересчитаны по курсам старше семи дней на дату оценки.",
        ),
      )
      .moveDown(0.6);
  }

  const left = doc.page.margins.left;
  const width = doc.page.width - left - doc.page.margins.right;
  const bottom = () => doc.page.height - doc.page.margins.bottom;

  function sectionHeading(section: ReportLine["section"], nextPage = false) {
    if (nextPage) {
      doc.addPage();
      doc
        .font("Body")
        .fontSize(9)
        .fillColor(muted)
        .text("FINORA · " + report.title);
      doc.moveDown(0.8);
    }
    doc.font("Heading").fontSize(13).fillColor(purple).text(sectionLabels[section]);
    doc.moveDown(0.45);
  }

  let section: ReportLine["section"] | undefined;
  for (const row of rows) {
    if (row.section !== section) {
      section = row.section;
      sectionHeading(section, doc.y > bottom() - 100);
    }
    const detail = [
      row.date ? date(row.date) : undefined,
      row.section !== "summary" ? entryLabels[row.type] : undefined,
      row.account,
      row.section === "transaction" ? row.category : undefined,
    ]
      .filter(Boolean)
      .join(" · ");
    const statements = [];
    if (row.destinationAccount && row.destinationAmount !== undefined && row.destinationCurrency) {
      statements.push(
        row.destinationAccount +
          " · " +
          money(locale, row.destinationAmount, row.destinationCurrency),
      );
    }
    if (row.converted !== undefined && row.currency !== currency) {
      statements.push(
        t("Reporting amount", "Hisobot summasi", "Сумма отчёта") + " · " + amount(row.converted),
      );
    }
    if (row.limit !== undefined && row.remaining !== undefined) {
      const percentage = new Intl.NumberFormat(intlLocale(locale), {
        maximumFractionDigits: 1,
        style: "percent",
      }).format((row.usage ?? 0) / 100);
      statements.push(
        t("Limit", "Limit", "Лимит") + " · " + money(locale, row.limit, row.currency),
      );
      statements.push(
        t("Remaining", "Qoldi", "Осталось") +
          " · " +
          money(locale, row.remaining, row.currency) +
          " (" +
          percentage +
          ")",
      );
    }
    if (row.missing)
      statements.push(
        t("Missing rates", "Yetishmayotgan kurslar", "Отсутствующие курсы") + " · " + row.missing,
      );
    if (row.stale)
      statements.push(t("Stale rates", "Eskirgan kurslar", "Устаревшие курсы") + " · " + row.stale);
    const labelWidth = width * 0.57;
    const amountWidth = width - labelWidth - 12;
    doc.font("Heading").fontSize(10);
    const labelHeight = doc.heightOfString(row.label, { width: labelWidth });
    doc.font("Body").fontSize(8.5);
    const extra = [detail, ...statements].filter(Boolean).join("\n");
    const detailsHeight = extra ? doc.heightOfString(extra, { width }) : 0;
    const lineHeight = Math.max(15, labelHeight) + detailsHeight + 13;
    if (doc.y + lineHeight > bottom()) sectionHeading(section, true);
    const y = doc.y;
    doc
      .font("Heading")
      .fontSize(10)
      .fillColor(dark)
      .text(row.label, left, y, { width: labelWidth });
    doc.text(money(locale, row.amount, row.currency), left + labelWidth + 12, y, {
      width: amountWidth,
      align: "right",
    });
    doc.y = y + Math.max(15, labelHeight);
    if (extra)
      doc
        .font("Body")
        .fontSize(8.5)
        .fillColor(muted)
        .text(extra, left, doc.y, { width, lineGap: 1 });
    doc
      .moveTo(left, doc.y + 4)
      .lineTo(left + width, doc.y + 4)
      .strokeColor(border)
      .lineWidth(0.5)
      .stroke();
    doc.y += 13;
    doc.x = left;
  }

  if (!rows.length)
    doc
      .font("Body")
      .fontSize(11)
      .fillColor(muted)
      .text(
        t("No records in this period.", "Bu davrda yozuvlar yo‘q.", "За этот период записей нет."),
      );
  doc.end();
  return bytes;
}
