import { CalendarClock, Clock, Repeat2, Wallet } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/feedback";
import { PageHeader } from "@/components/ui/page-header";
import { categoryName } from "@/features/finance/categories";
import { getAccounts, getCategories, readRows } from "@/features/finance/data";
import { displayDate, localDate, money } from "@/features/finance/format";
import { fin } from "@/features/finance/messages";
import {
  DeleteRecurringRule,
  RecurringEditor,
  ToggleRecurringRule,
} from "@/features/recurring/controls";
import { recur } from "@/features/recurring/messages";
import type { RecurringRule } from "@/features/recurring/model";
import { getWorkspace } from "@/lib/supabase/server";

export default async function RecurringPage() {
  const { supabase, user, locale, timezone } = await getWorkspace();
  const today = localDate(timezone);
  const [accounts, categories, rules] = await Promise.all([
    getAccounts(supabase, user.id),
    getCategories(supabase, user.id),
    readRows<RecurringRule>((from, to) =>
      supabase
        .from("recurring_rules")
        .select(
          "id,kind,account_id,category_id,currency,amount_minor,description,notes,tags,cadence,starts_on,next_on,paused",
        )
        .eq("user_id", user.id)
        .order("paused")
        .order("next_on")
        .order("id")
        .range(from, to),
    ),
  ]);
  const accountsById = new Map(accounts.map((account) => [account.id, account.name]));
  const categoriesById = new Map(
    categories.map((category) => [category.id, categoryName(locale, category)]),
  );
  const activeAccount = accounts.some((account) => !account.archived_at);
  const upcoming = rules.filter((item) => !item.paused).slice(0, 8);
  return (
    <>
      <PageHeader
        title={recur(locale, "page")}
        description={recur(locale, "intro")}
        actions={
          activeAccount ? (
            <RecurringEditor
              locale={locale}
              accounts={accounts}
              categories={categories}
              today={today}
            />
          ) : (
            <Button asChild>
              <Link href="/accounts">
                <Wallet size={18} aria-hidden="true" />
                {recur(locale, "addAccount")}
              </Link>
            </Button>
          )
        }
      />
      {!rules.length ? (
        <section className="panel">
          <EmptyState
            icon={Repeat2}
            title={recur(locale, "noRules")}
            description={recur(locale, activeAccount ? "empty" : "needAccount")}
          />
        </section>
      ) : (
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
          <section className="panel">
            <h2 className="section-title mb-2">{recur(locale, "rules")}</h2>
            <ul className="divide-y divide-border">
              {rules.map((rule) => (
                <li
                  key={rule.id}
                  className="grid min-w-0 gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/12 text-primary">
                      <Repeat2 size={18} aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="wrap-anywhere font-medium">{rule.description}</p>
                      <p className="muted mt-1 wrap-anywhere text-sm">
                        {[
                          fin(locale, rule.kind),
                          accountsById.get(rule.account_id),
                          rule.category_id && categoriesById.get(rule.category_id),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                      <p className="mt-2 flex flex-wrap items-center gap-1.5">
                        <span className="pill">{recur(locale, rule.cadence)}</span>
                        <span className={"pill " + (rule.paused ? "muted" : "text-income")}>
                          {recur(locale, rule.paused ? "paused" : "active")}
                        </span>
                        {!rule.paused && (
                          <time dateTime={rule.next_on} className="pill muted">
                            <Clock size={13} aria-hidden="true" />
                            <span className="sr-only">{recur(locale, "nextDate")} </span>
                            {displayDate(locale, rule.next_on)}
                          </time>
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                    <p
                      className={
                        "me-auto font-semibold tabular-nums " +
                        (rule.kind === "income" ? "text-income" : "text-expense")
                      }
                    >
                      {rule.kind === "income" && "+"}
                      {money(
                        locale,
                        rule.kind === "income" ? rule.amount_minor : -rule.amount_minor,
                        rule.currency,
                      )}
                    </p>
                    <div className="flex">
                      <ToggleRecurringRule locale={locale} rule={rule} />
                      <RecurringEditor
                        locale={locale}
                        accounts={accounts}
                        categories={categories}
                        today={today}
                        rule={rule}
                      />
                      <DeleteRecurringRule locale={locale} id={rule.id} />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
          <section className="panel">
            <h2 className="section-title">{recur(locale, "next")}</h2>
            <p className="muted my-2 text-sm">{recur(locale, "nextDescription")}</p>
            {upcoming.length ? (
              <ul className="divide-y divide-border">
                {upcoming.map((rule) => (
                  <li key={rule.id} className="flex min-w-0 items-start gap-2.5 py-3">
                    <CalendarClock
                      className="mt-0.5 shrink-0 text-primary"
                      size={16}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 grow">
                      <p className="wrap-anywhere text-sm font-medium">{rule.description}</p>
                      <time dateTime={rule.next_on} className="muted text-xs">
                        {displayDate(locale, rule.next_on)}
                      </time>
                    </div>
                    <p className="shrink-0 text-sm font-medium tabular-nums">
                      {money(locale, rule.amount_minor, rule.currency)}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon={CalendarClock} title={recur(locale, "noUpcoming")} />
            )}
          </section>
        </div>
      )}
    </>
  );
}
