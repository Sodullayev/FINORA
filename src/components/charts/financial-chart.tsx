"use client";

import dynamic from "next/dynamic";
import type { Locale } from "@/i18n/locales";

export type FinancialPoint = {
  label: string;
  values: Record<string, number | null>;
  formatted: Record<string, string>;
  color?: string;
};

export type FinancialChartProps = {
  locale: Locale;
  points: FinancialPoint[];
  series: { key: string; label: string; color: string }[];
  mode?: "bar" | "line" | "area" | "donut";
  emptyText: string;
};

const Chart = dynamic(() => import("./financial-chart-canvas"), {
  ssr: false,
  loading: () => (
    <div aria-hidden="true" className="h-[255px] animate-pulse rounded-xl bg-muted/50" />
  ),
});

export function FinancialChart(props: FinancialChartProps) {
  if (!props.points.some((point) => props.series.some(({ key }) => point.values[key] != null))) {
    return (
      <p className="muted grid min-h-[255px] place-items-center p-5 text-center text-sm">
        {props.emptyText}
      </p>
    );
  }
  return <Chart {...props} />;
}
