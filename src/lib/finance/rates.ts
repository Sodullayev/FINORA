import type { Currency } from "@/features/finance/model";

export type RateQuote = { rate: string; source: string; observed_at: string };
export type RateRow = RateQuote & {
  base_currency: Currency;
  quote_currency: Currency;
  created_at: string;
  id: string;
};
export type RateSnapshot = Partial<Record<Currency, RateQuote>>;
export type ConvertedAmount = { minor: bigint | null; stale: boolean; quote?: RateQuote };

const scale = 10n ** 18n;
const dayMs = 86_400_000;

export function divideRound(numerator: bigint, denominator: bigint): bigint {
  if (denominator <= 0n) throw new RangeError("A positive divisor is required.");
  const abs = numerator < 0n ? -numerator : numerator;
  const rounded = (abs + denominator / 2n) / denominator;
  return numerator < 0n ? -rounded : rounded;
}

function parseRate(rate: string): bigint | null {
  const match = /^([0-9]+)(?:\.([0-9]{1,18}))?$/.exec(rate);
  if (!match) return null;
  const result = BigInt(match[1]) * scale + BigInt((match[2] ?? "").padEnd(18, "0"));
  return result > 0n ? result : null;
}

function serializeRate(value: bigint) {
  return String(value / scale) + "." + String(value % scale).padStart(18, "0");
}

function rank(timestamp: string): bigint {
  const micros = /\.(\d+)/.exec(timestamp)?.[1]?.padEnd(6, "0").slice(3, 6) ?? "0";
  return BigInt(Date.parse(timestamp)) * 1_000n + BigInt(micros);
}

function pair(base: Currency, quote: Currency) {
  return base + "/" + quote;
}

export type RateLookup = ReturnType<typeof createRateLookup>;

export function createRateLookup(rows: RateRow[]) {
  type Indexed = { observed: bigint; created: bigint; rate: RateRow };
  const index = new Map<string, Indexed[]>();
  for (const rate of rows) {
    if (!parseRate(rate.rate) || !Number.isFinite(Date.parse(rate.observed_at))) continue;
    const key = pair(rate.base_currency, rate.quote_currency);
    const values = index.get(key) ?? [];
    values.push({ observed: rank(rate.observed_at), created: rank(rate.created_at), rate });
    index.set(key, values);
  }
  for (const values of index.values()) {
    values.sort((a, b) =>
      a.observed < b.observed
        ? -1
        : a.observed > b.observed
          ? 1
          : a.created < b.created
            ? -1
            : a.created > b.created
              ? 1
              : a.rate.id.localeCompare(b.rate.id),
    );
  }

  function latest(base: Currency, quote: Currency, cutoff: bigint) {
    const values = index.get(pair(base, quote));
    if (!values) return;
    let low = 0;
    let high = values.length;
    while (low < high) {
      const pivot = Math.floor((low + high) / 2);
      if (values[pivot].observed < cutoff) low = pivot + 1;
      else high = pivot;
    }
    return low > 0 ? values[low - 1] : undefined;
  }

  function oneLeg(from: Currency, to: Currency, cutoff: bigint): RateQuote | undefined {
    const direct = latest(from, to, cutoff);
    const inverse = latest(to, from, cutoff);
    if (direct && (!inverse || direct.observed >= inverse.observed)) return direct.rate;
    if (!inverse) return;
    const rate = parseRate(inverse.rate.rate);
    if (!rate) return;
    return {
      rate: serializeRate(divideRound(scale * scale, rate)),
      source: inverse.rate.source,
      observed_at: inverse.rate.observed_at,
    };
  }

  return function findQuote(from: Currency, to: Currency, asOf: string): RateQuote | undefined {
    if (from === to) return;
    const cutoff = BigInt(Date.parse(asOf + "T00:00:00Z") + dayMs) * 1_000n;
    const direct = oneLeg(from, to, cutoff);
    if (direct || from === "UZS" || to === "UZS") return direct;
    const first = oneLeg(from, "UZS", cutoff);
    const second = oneLeg("UZS", to, cutoff);
    if (!first || !second) return;
    const a = parseRate(first.rate);
    const b = parseRate(second.rate);
    if (!a || !b) return;
    return {
      rate: serializeRate(divideRound(a * b, scale)),
      source: first.source === second.source ? first.source : first.source + "+" + second.source,
      observed_at:
        rank(first.observed_at) < rank(second.observed_at) ? first.observed_at : second.observed_at,
    };
  };
}

export function convertMinor(
  minor: bigint,
  from: Currency,
  to: Currency,
  asOf: string,
  lookup: RateLookup,
  snapshot?: RateSnapshot,
): ConvertedAmount {
  if (minor === 0n || from === to) return { minor, stale: false };
  const quote = snapshot?.[to] ?? lookup(from, to, asOf);
  const rate = quote && parseRate(quote.rate);
  if (!rate) return { minor: null, stale: false };
  return {
    minor: divideRound(minor * rate, scale),
    stale: Date.parse(quote.observed_at) < Date.parse(asOf + "T00:00:00Z") - 7 * dayMs,
    quote,
  };
}
