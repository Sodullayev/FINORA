import { getOptionalWorkspace } from "@/lib/supabase/server";
import { localDate } from "@/features/finance/format";
import { renderReportCsv } from "@/features/insights/report-csv";
import { loadReport } from "@/features/insights/report-data";
import { parseReportSelection } from "@/features/insights/report-selection";
import { tr } from "@/i18n/locales";

export const runtime = "nodejs";

const cacheHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

export async function GET(request: Request) {
  try {
    const workspace = await getOptionalWorkspace();
    if (!workspace)
      return Response.json(
        { error: "authentication_required" },
        { status: 401, headers: cacheHeaders },
      );
    const query = new URL(request.url).searchParams;
    const selection = parseReportSelection(query, localDate(workspace.timezone));
    const format = query.get("format");
    if (!selection || (format !== "csv" && format !== "pdf")) {
      return Response.json(
        {
          error: tr(
            workspace.locale,
            "Choose a valid report period and format.",
            "Hisobot davri va formatini to‘g‘ri tanlang.",
            "Выберите корректный период и формат отчёта.",
          ),
        },
        { status: 400, headers: cacheHeaders },
      );
    }
    const report = await loadReport(workspace, selection);
    const filename = "finora-" + report.kind + "-" + report.range.from + "." + format;
    const headers = {
      ...cacheHeaders,
      "Content-Type": format === "pdf" ? "application/pdf" : "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="' + filename + '"',
    };

    if (format === "csv") return new Response(renderReportCsv(report), { headers });
    const { renderReportPdf } = await import("@/features/insights/report-pdf");
    return new Response(new Uint8Array(await renderReportPdf(report)), { headers });
  } catch {
    return Response.json({ error: "report_unavailable" }, { status: 500, headers: cacheHeaders });
  }
}
