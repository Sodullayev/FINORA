import { CircleAlert } from "lucide-react";
import { displayDate } from "@/features/finance/format";
import { intlLocale, tr, type Locale } from "@/i18n/locales";
import type { RateRow } from "@/lib/finance/rates";

function formattedRate(locale: Locale, rate: string) {
  const [whole, decimal = ""] = rate.split(".");
  const formatting = new Intl.NumberFormat(intlLocale(locale));
  const integer = formatting.format(BigInt(whole));
  const fraction = decimal.replace(/0+$/, "");
  if (!fraction) return integer;
  const separator =
    formatting.formatToParts(1.1).find((part) => part.type === "decimal")?.value ?? ".";
  return integer + separator + fraction;
}

export function RateHistory({
  rows,
  today,
  locale,
}: {
  rows: RateRow[];
  today: string;
  locale: Locale;
}) {
  const t = (en: string, uz: string, ru: string) => tr(locale, en, uz, ru);
  const cutoff = Date.parse(today + "T00:00:00.000Z") - 7 * 86_400_000;
  if (!rows.length)
    return (
      <p className="empty-state muted text-sm">
        {t(
          "No exchange rates saved yet.",
          "Valyuta kurslari hali saqlanmagan.",
          "Курсы валют пока не сохранены.",
        )}
      </p>
    );
  return (
    <ul className="divide-y divide-border">
      {rows.map((row) => {
        const stale = Date.parse(row.observed_at) < cutoff;
        return (
          <li
            key={row.id}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-1 py-3 text-sm"
          >
            <div>
              <p className="font-semibold">
                {row.base_currency} → {row.quote_currency}
              </p>
              <p className="muted text-xs">
                {row.source === "cbu"
                  ? t(
                      "Central Bank of Uzbekistan",
                      "O‘zbekiston Markaziy banki",
                      "Центральный банк Узбекистана",
                    )
                  : t("Manual", "Qo‘lda kiritilgan", "Введён вручную")}
                {" · "}
                <time dateTime={row.observed_at}>
                  {displayDate(locale, row.observed_at.slice(0, 10))}
                </time>
              </p>
            </div>
            <div className="text-right">
              <p className="font-semibold break-all tabular-nums">
                {formattedRate(locale, row.rate)}
              </p>
              {stale && (
                <span className="inline-flex items-center gap-1 text-xs text-amber-700 dark:text-amber-300">
                  <CircleAlert size={13} aria-hidden="true" />
                  {t("Stale", "Eskirgan", "Устаревший")}
                </span>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
