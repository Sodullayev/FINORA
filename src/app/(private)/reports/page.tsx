import type { Metadata } from "next";
import { FileText } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { localDate } from "@/features/finance/format";
import { ReportForm } from "@/features/insights/report-form";
import { tr } from "@/i18n/locales";
import { getWorkspace } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getWorkspace();
  return { title: tr(locale, "Reports", "Hisobotlar", "Отчёты") };
}

export default async function ReportsPage() {
  const { locale, profile, timezone } = await getWorkspace();
  const t = (en: string, uz: string, ru: string) => tr(locale, en, uz, ru);
  return (
    <div className="grid max-w-3xl gap-6">
      <PageHeader
        title={t("Reports", "Hisobotlar", "Отчёты")}
        description={t(
          "Choose a period and download a financial report.",
          "Davrni tanlang va moliyaviy hisobotni yuklab oling.",
          "Выберите период и скачайте финансовый отчёт.",
        )}
      />
      <ReportForm locale={locale} today={localDate(timezone)} />
      <section className="panel flex items-start gap-3">
        <FileText size={21} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
        <div className="grid gap-1">
          <h2 className="section-title">
            {t("Reporting currency", "Hisobot valyutasi", "Валюта отчёта")} ·{" "}
            {profile.base_currency}
          </h2>
          <p className="muted text-sm">
            {t(
              "Reports include original currency amounts, the report period, and the generation time. Converted totals reflect the available exchange rates.",
              "Hisobotda asl valyutadagi summalar, hisobot davri va yaratilish vaqti ko‘rsatiladi. Konvertatsiya qilingan jamilar mavjud valyuta kurslari bo‘yicha hisoblanadi.",
              "В отчёты входят суммы в исходных валютах, период и время создания. Пересчитанные итоги основаны на доступных курсах.",
            )}
          </p>
        </div>
      </section>
    </div>
  );
}
