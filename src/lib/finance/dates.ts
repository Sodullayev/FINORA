import {
  addDays,
  addMonths,
  addYears,
  differenceInCalendarDays,
  endOfMonth,
  endOfWeek,
  endOfYear,
  format,
  parseISO,
  startOfMonth,
  startOfWeek,
  startOfYear,
} from "date-fns";
import { dateSchema } from "@/features/finance/validation";

export const periods = [
  "today",
  "week",
  "month",
  "last-month",
  "three-months",
  "six-months",
  "year",
  "custom",
] as const;
export type Period = (typeof periods)[number];
export type DateRange = { from: string; to: string };
export type RangeSelection = DateRange & { period: Period; invalid: boolean };
export type DateQuery = {
  range?: string | string[];
  from?: string | string[];
  to?: string | string[];
};

const iso = (date: Date) => format(date, "yyyy-MM-dd");
const weekOptions = { weekStartsOn: 1 } as const;

export function monthStart(date: string) {
  return date.slice(0, 7) + "-01";
}

export function lastOfMonth(date: string) {
  return iso(endOfMonth(parseISO(date)));
}

export function dateAfter(date: string, days: number) {
  return iso(addDays(parseISO(date), days));
}

export function resolveRange(
  query: DateQuery,
  today: string,
  defaultPeriod: Period = "month",
): RangeSelection {
  const period = periods.find((p) => p === query.range) ?? defaultPeriod;
  const now = parseISO(today);
  switch (period) {
    case "today":
      return { from: today, to: today, period, invalid: false };
    case "week":
      return { from: iso(startOfWeek(now, weekOptions)), to: today, period, invalid: false };
    case "last-month": {
      const last = addMonths(now, -1);
      return { from: iso(startOfMonth(last)), to: iso(endOfMonth(last)), period, invalid: false };
    }
    case "three-months":
    case "six-months": {
      const first = addMonths(startOfMonth(now), period === "three-months" ? -2 : -5);
      return { from: iso(first), to: today, period, invalid: false };
    }
    case "year":
      return { from: iso(startOfYear(now)), to: today, period, invalid: false };
    case "custom": {
      const from = dateSchema.safeParse(query.from);
      const to = dateSchema.safeParse(query.to);
      if (from.success && to.success && from.data <= to.data) {
        return { from: from.data, to: to.data, period, invalid: false };
      }
      return { from: monthStart(today), to: today, period, invalid: true };
    }
    default:
      return { from: monthStart(today), to: today, period, invalid: false };
  }
}

export function precedingRange(range: DateRange, unit: "month" | "year"): DateRange | null {
  const shift = unit === "month" ? addMonths : addYears;
  const from = shift(parseISO(range.from), -1);
  if (from.getFullYear() < 1) return null;
  return { from: iso(from), to: iso(shift(parseISO(range.to), -1)) };
}

export type Grain = "day" | "week" | "month" | "year";

export function chooseGrain(range: DateRange): Grain {
  const days = differenceInCalendarDays(parseISO(range.to), parseISO(range.from)) + 1;
  if (days <= 32) return "day";
  if (days <= 100) return "week";
  return days <= 730 ? "month" : "year";
}

const startOf = {
  day: (date: Date) => date,
  week: (date: Date) => startOfWeek(date, weekOptions),
  month: startOfMonth,
  year: startOfYear,
};

const endOf = {
  day: (date: Date) => date,
  week: (date: Date) => endOfWeek(date, weekOptions),
  month: endOfMonth,
  year: endOfYear,
};

export function bucketFor(date: string, grain: Grain): string {
  if (grain === "day") return date;
  if (grain === "month") return monthStart(date);
  if (grain === "year") return date.slice(0, 4) + "-01-01";
  return iso(startOf.week(parseISO(date)));
}

export function dateBuckets(range: DateRange, grain: Grain): { key: string; end: string }[] {
  const buckets: { key: string; end: string }[] = [];
  let day = startOf[grain](parseISO(range.from));
  const last = parseISO(range.to);
  while (day <= last) {
    const end = endOf[grain](day);
    buckets.push({ key: iso(day), end: iso(end < last ? end : last) });
    day = addDays(end, 1);
  }
  return buckets;
}
