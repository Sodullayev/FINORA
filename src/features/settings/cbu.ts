import "server-only";

import Decimal from "decimal.js";
import { z } from "zod";
import { dateSchema } from "@/features/finance/validation";

const sourceUrl = "https://cbu.uz/ru/arkhiv-kursov-valyut/json/";
const Precision = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_UP });
const providerRow = z.object({
  Ccy: z.enum(["USD", "EUR"]),
  Nominal: z.string().regex(/^\d{1,8}$/),
  Rate: z.string().regex(/^\d{1,9}(?:\.\d{1,18})?$/),
  Date: z.string().regex(/^\d{2}\.\d{2}\.\d{4}$/),
});

export async function fetchOfficialRates(today: string) {
  const response = await fetch(sourceUrl, {
    signal: AbortSignal.timeout(8_000),
    next: { revalidate: 3600 },
    headers: { accept: "application/json" },
  });
  if (!response.ok) throw new Error("CBU rates are unavailable.");
  const rows = z
    .array(z.unknown())
    .max(1000)
    .parse(await response.json());
  const quotes = new Map<
    string,
    { base_currency: "USD" | "EUR"; rate: string; observed_at: string }
  >();
  for (const row of rows) {
    const validated = providerRow.safeParse(row);
    if (!validated.success) continue;
    const { Ccy, Nominal, Rate, Date: observed } = validated.data;
    const date = observed.split(".").reverse().join("-");
    if (!dateSchema.safeParse(date).success || date > today || new Precision(Nominal).lte(0))
      continue;
    const rate = new Precision(Rate).div(Nominal).toDecimalPlaces(18);
    if (rate.lt("0.00000001") || rate.gt("100000000")) continue;
    quotes.set(Ccy, {
      base_currency: Ccy,
      rate: rate.toFixed(),
      observed_at: date + "T00:00:00.000Z",
    });
  }
  if (quotes.size !== 2) throw new Error("CBU rates are unavailable.");
  return [...quotes.values()];
}
