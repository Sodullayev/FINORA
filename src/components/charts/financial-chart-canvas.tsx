"use client";

import { motion, useReducedMotion } from "motion/react";
import { useId } from "react";
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { intlLocale } from "@/i18n/locales";
import type { FinancialChartProps } from "./financial-chart";

export default function FinancialChartCanvas({
  locale,
  points,
  series,
  mode = "bar",
}: FinancialChartProps) {
  const id = useId();
  const noMotion = useReducedMotion();
  const compact = new Intl.NumberFormat(intlLocale(locale), {
    notation: "compact",
    maximumFractionDigits: 1,
  });
  const plot = points.map((point) => ({
    ...point.values,
    label: point.label,
    formatted: point.formatted,
    fill: point.color,
  }));
  const tooltipTheme = {
    color: "var(--foreground)",
    background: "var(--card)",
    border: "1px solid var(--border)",
    borderRadius: 10,
    fontSize: 12,
  };

  return (
    <motion.div
      initial={noMotion ? false : { opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: noMotion ? 0 : 0.22 }}
      className="min-w-0"
    >
      {mode === "donut" && series[0] ? (
        <ResponsiveContainer width="100%" height={255} minWidth={0}>
          <PieChart accessibilityLayer>
            <Pie
              data={plot}
              dataKey={series[0].key}
              nameKey="label"
              innerRadius="58%"
              outerRadius="83%"
              cornerRadius={3}
              paddingAngle={2}
              stroke="var(--card)"
              fill={series[0].color}
              isAnimationActive={false}
            />
            <Tooltip
              contentStyle={tooltipTheme}
              labelStyle={{ color: "var(--foreground)" }}
              itemStyle={{ color: "var(--foreground)" }}
              formatter={(value, name, item) => {
                const payload = item.payload as (typeof plot)[number] | undefined;
                return [
                  payload?.formatted?.[series[0].key] ?? String(value ?? ""),
                  String(name ?? ""),
                ];
              }}
            />
          </PieChart>
        </ResponsiveContainer>
      ) : (
        <>
          {series.length > 1 && (
            <div className="flex flex-wrap gap-3 pb-3 text-xs">
              {series.map(({ key, label, color }) => (
                <span key={key} className="muted inline-flex items-center gap-1.5">
                  <span
                    className="size-2.5 rounded-sm"
                    aria-hidden="true"
                    style={{ background: color }}
                  />
                  {label}
                </span>
              ))}
            </div>
          )}
          <ResponsiveContainer width="100%" height={255} minWidth={0}>
            <ComposedChart
              data={plot}
              accessibilityLayer
              margin={{ top: 12, right: 8, left: 4, bottom: 2 }}
            >
              <defs>
                {series.map(({ key, color }) => (
                  <linearGradient key={key} id={id + key} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={color} stopOpacity={0.33} />
                    <stop offset="100%" stopColor={color} stopOpacity={0.035} />
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 4" />
              <XAxis
                dataKey="label"
                tick={{ fill: "var(--muted-text)", fontSize: 11 }}
                tickMargin={10}
                tickLine={false}
                axisLine={false}
                minTickGap={24}
              />
              <YAxis
                width={58}
                tick={{ fill: "var(--muted-text)", fontSize: 11 }}
                tickFormatter={(value: number) => compact.format(value)}
                tickLine={false}
                axisLine={false}
              />
              <ReferenceLine y={0} stroke="var(--border)" />
              <Tooltip
                cursor={{ fill: "var(--surface)", opacity: 0.25 }}
                contentStyle={tooltipTheme}
                labelStyle={{ color: "var(--foreground)" }}
                itemStyle={{ color: "var(--foreground)" }}
                formatter={(value, name, item) => {
                  const key = String(item.dataKey);
                  const payload = item.payload as (typeof plot)[number] | undefined;
                  return [payload?.formatted?.[key] ?? String(value ?? ""), String(name ?? "")];
                }}
              />
              {series.map(({ key, label, color }) => {
                if (mode === "area") {
                  return (
                    <Area
                      key={key}
                      dataKey={key}
                      name={label}
                      type="monotone"
                      stroke={color}
                      strokeWidth={2.25}
                      fill={"url(#" + id + key + ")"}
                      isAnimationActive={false}
                    />
                  );
                }
                if (mode === "line") {
                  return (
                    <Line
                      key={key}
                      dataKey={key}
                      name={label}
                      type="monotone"
                      stroke={color}
                      strokeWidth={2.25}
                      dot={{ r: 2.5 }}
                      activeDot={{ r: 4 }}
                      isAnimationActive={false}
                    />
                  );
                }
                return (
                  <Bar
                    key={key}
                    dataKey={key}
                    name={label}
                    fill={color}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={34}
                    isAnimationActive={false}
                  />
                );
              })}
            </ComposedChart>
          </ResponsiveContainer>
        </>
      )}
    </motion.div>
  );
}
