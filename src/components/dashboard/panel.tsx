import Link from "next/link";
import { ArrowUpRight, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Metric({
  label,
  value,
  detail,
  icon: Icon,
  featured = false,
  tone,
}: {
  label: string;
  value: string;
  detail?: string;
  icon: LucideIcon;
  featured?: boolean;
  tone?: "income" | "expense";
}) {
  return (
    <section
      aria-label={label}
      className={cn(
        "panel relative flex min-h-32 min-w-0 flex-col justify-between gap-3 overflow-hidden",
        featured && "border-primary/30 bg-gradient-to-br from-primary/17 via-card to-card",
      )}
    >
      <div className="flex justify-between gap-3">
        <h2 className="muted text-sm font-medium">{label}</h2>
        <span
          className={cn(
            "grid size-8 shrink-0 place-items-center rounded-[9px] bg-muted text-primary",
            tone === "income" && "text-income",
            tone === "expense" && "text-expense",
          )}
        >
          <Icon size={17} aria-hidden="true" />
        </span>
      </div>
      <div>
        <p
          className={cn(
            "text-[clamp(1.2rem,2.4vw,1.85rem)] leading-tight font-semibold tracking-[-0.055em] wrap-anywhere tabular-nums",
            tone === "income" && "text-income",
            tone === "expense" && "text-expense",
          )}
        >
          {value}
        </p>
        {detail && <p className="muted mt-1 text-xs wrap-anywhere">{detail}</p>}
      </div>
    </section>
  );
}

export function DashboardPanel({
  title,
  description,
  href,
  linkLabel,
  children,
}: {
  title: string;
  description?: string;
  href?: string;
  linkLabel?: string;
  children: ReactNode;
}) {
  return (
    <section className="panel min-w-0">
      <header className="mb-4 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="section-title">{title}</h2>
          {description && <p className="muted mt-1 text-xs">{description}</p>}
        </div>
        {href && linkLabel && (
          <Link
            className="inline-flex shrink-0 items-center gap-1.5 pt-0.5 text-xs font-semibold text-primary underline-offset-4 hover:underline"
            href={href}
          >
            {linkLabel}
            <ArrowUpRight aria-hidden="true" size={14} />
          </Link>
        )}
      </header>
      {children}
    </section>
  );
}
