import { intlLocale, type Locale } from "@/i18n/locales";
import type { Currency, Minor } from "./model";

export const MAX_AMOUNT_MINOR = 100_000_000_000_000;

export function toMinorUnits(value: string): number | null {
  const match = /^(-?)(\d{1,13})(?:[.,](\d{1,2}))?$/.exec(value.trim());
  if (!match) return null;
  const [, sign, integer, fraction = ""] = match;
  const amount = BigInt(integer) * 100n + BigInt(fraction.padEnd(2, "0"));
  if (amount > BigInt(MAX_AMOUNT_MINOR)) return null;
  return Number(sign === "-" ? -amount : amount);
}

export function fromMinorUnits(value: Minor): string {
  const amount = BigInt(value);
  const absolute = amount < 0n ? -amount : amount;
  const fractional = (absolute % 100n).toString().padStart(2, "0");
  return (amount < 0n ? "-" : "") + absolute / 100n + "." + fractional;
}

export function money(locale: Locale, value: Minor, currency: Currency): string {
  const isoLocale = intlLocale(locale);
  const amount = BigInt(value);
  const absolute = amount < 0n ? -amount : amount;
  const units = absolute / 100n;
  const cents = absolute % 100n;
  const whole = amount < 0n ? (units === 0n ? -0 : -units) : units;
  const decimal = new Intl.NumberFormat(isoLocale, {
    minimumIntegerDigits: 2,
    useGrouping: false,
  }).format(cents);
  return new Intl.NumberFormat(isoLocale, {
    style: "currency",
    currency,
    currencyDisplay: "code",
    minimumFractionDigits: cents === 0n ? 0 : 2,
    maximumFractionDigits: 2,
  })
    .formatToParts(whole)
    .map((part) => (part.type === "fraction" ? decimal : part.value))
    .join("");
}

export function localDate(timezone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const piece = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value;
  return [piece("year"), piece("month"), piece("day")].join("-");
}

export function displayDate(
  locale: Locale,
  date: string,
  options: Intl.DateTimeFormatOptions = { dateStyle: "medium" },
): string {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    ...options,
    timeZone: "UTC",
  }).format(new Date(date + "T00:00:00.000Z"));
}

export function percent(numerator: bigint, denominator: bigint): number | null {
  if (denominator === 0n) return null;
  const negative = numerator < 0n !== denominator < 0n;
  const scaled = (numerator < 0n ? -numerator : numerator) * 1000n;
  const divisor = denominator < 0n ? -denominator : denominator;
  const rounded = (scaled + divisor / 2n) / divisor;
  return Number(negative ? -rounded : rounded) / 10;
}
