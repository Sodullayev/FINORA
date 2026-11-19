import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, Gauge, TriangleAlert } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/feedback";
import { PageHeader } from "@/components/ui/page-header";
import { categoryName } from "@/features/finance/categories";
import { getCategories } from "@/features/finance/data";
import { displayDate, localDate, money } from "@/features/finance/format";
import { BudgetDelete, BudgetEditor } from "@/features/plans/forms";
import { getBudgetStatuses } from "@/features/plans/data";
import { BudgetBadge, budgetLevel, Progress } from "@/features/plans/progress";
import { monthSchema } from "@/features/plans/schema";
import { tr } from "@/i18n/locales";
import { getWorkspace } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getWorkspace();
  return { title: tr(locale, "Budgets", "Byudjetlar", "Бюджеты") };
}

export default async function BudgetsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string | string[] }>;
}) {
  const [{ supabase, user, profile, locale, timezone }, params] = await Promise.all([
    getWorkspace(),
    searchParams,
  ]);
  const t = (en: string, uz: string, ru: string) => tr(locale, en, uz, ru);
  const requestedMonth = monthSchema.safeParse(params.month);
  const month = requestedMonth.success ? requestedMonth.data : localDate(timezone).slice(0, 7);
  const monthStart = month + "-01";
  const [budgets, categories] = await Promise.all([
    getBudgetStatuses(supabase, user.id, monthStart),
    getCategories(supabase, user.id),
  ]);
  const labels = new Map(categories.map((category) => [category.id, category]));
  const canCreate = categories.some(
    (category) => category.kind === "expense" && !category.archived_at,
  );
  const monthLabel = displayDate(locale, monthStart, { month: "long", year: "numeric" });
  const usage = t("Budget usage", "Byudjetdan foydalanish", "Использование бюджета");

  return (
    <div className="grid gap-6">
      <PageHeader
        title={t("Budgets", "Byudjetlar", "Бюджеты")}
        description={t(
          "Set monthly limits by category and see how much you have left to spend.",
          "Toifalar bo‘yicha oylik limitlar belgilang va qancha sarflashingiz mumkinligini ko‘ring.",
          "Задавайте месячные лимиты по категориям и следите за остатком.",
        )}
        actions={
          <BudgetEditor
            locale={locale}
            categories={categories}
            month={month}
            defaultCurrency={profile.base_currency}
          />
        }
      />

      <div className="panel flex flex-wrap items-end justify-between gap-4 p-4 sm:px-5">
        <div className="flex min-w-0 items-center gap-3 self-center">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/12 text-primary">
            <CalendarDays size={18} aria-hidden="true" />
          </span>
          <h2 className="text-lg font-semibold tracking-tight first-letter:uppercase">
            {monthLabel}
          </h2>
        </div>
        <form action="/budgets" className="flex flex-wrap items-end gap-2">
          <div className="grid gap-1">
            <label htmlFor="budget-month" className="field-label">
              {t("Month", "Oy", "Месяц")}
            </label>
            <input
              id="budget-month"
              type="month"
              name="month"
              className="field"
              min="0001-01"
              max="9999-12"
              required
              defaultValue={month}
            />
          </div>
          <Button type="submit" variant="outline">
            {t("Apply", "Qo‘llash", "Применить")}
          </Button>
        </form>
      </div>
      {budgets.length === 0 ? (
        <EmptyState
          icon={Gauge}
          title={t(
            "No budgets this month",
            "Bu oyda byudjetlar yo‘q",
            "Нет бюджетов в этом месяце",
          )}
          description={
            canCreate
              ? t(
                  "Add a limit for an expense category to start tracking your spending.",
                  "Xarajatlarni kuzatish uchun xarajat toifasiga limit belgilang.",
                  "Добавьте лимит для категории расходов, чтобы отслеживать траты.",
                )
              : t(
                  "Add an expense category before creating a budget.",
                  "Byudjet yaratishdan oldin xarajat toifasini qo‘shing.",
                  "Добавьте категорию расходов, прежде чем создавать бюджет.",
                )
          }
          action={
            !canCreate && (
              <Link className={buttonVariants({ variant: "outline" })} href="/categories">
                {t("Manage categories", "Toifalarni boshqarish", "Настроить категории")}
              </Link>
            )
          }
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {budgets.map((budget) => {
            const category = labels.get(budget.category_id);
            const spent = BigInt(budget.spent_minor);
            const limit = BigInt(budget.limit_minor);
            const remaining = limit - spent;
            const level = budgetLevel(spent, limit, budget.warning_percent);
            const detail = [
              { label: t("Spent", "Sarflandi", "Потрачено"), amount: spent },
              { label: t("Limit", "Limit", "Лимит"), amount: limit },
              { label: t("Remaining", "Qoldi", "Осталось"), amount: remaining },
            ];
            return (
              <article key={budget.id} className="panel flex min-w-0 flex-col gap-5 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: category?.color ?? "#8b5cf6" }}
                      aria-hidden="true"
                    />
                    <h2 className="break-words text-lg font-semibold tracking-tight">
                      {category
                        ? categoryName(locale, category)
                        : t("Expense category", "Xarajat toifasi", "Категория расходов")}
                    </h2>
                  </div>
                  <BudgetBadge locale={locale} level={level} />
                </div>

                <Progress
                  locale={locale}
                  current={spent}
                  target={limit}
                  label={usage}
                  tone={level}
                />

                <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {detail.map(({ label, amount }) => (
                    <div key={label} className="min-w-0">
                      <dt className="muted text-xs">{label}</dt>
                      <dd className="break-words text-sm font-semibold tabular-nums">
                        {money(locale, amount, budget.currency)}
                      </dd>
                    </div>
                  ))}
                </dl>

                {budget.unconverted_count > 0 && (
                  <p className="muted flex items-start gap-2 text-xs">
                    <TriangleAlert
                      size={15}
                      aria-hidden="true"
                      className="shrink-0 text-amber-500"
                    />
                    {t(
                      "Some expenses need an exchange rate. Spending shown is the subtotal with available rates.",
                      "Ayrim xarajatlar uchun kurs kerak. Hozir mavjud kurslar bo‘yicha jami ko‘rsatilgan.",
                      "Для части расходов нужен курс. Показана сумма по доступным курсам.",
                    )}
                  </p>
                )}

                {budget.stale_rate_count > 0 && (
                  <p className="muted text-xs">
                    {t(
                      "Some expenses use exchange rates over seven days old at the transaction date.",
                      "Ayrim xarajatlar uchun tranzaksiya sanasidan yetti kundan eski valyuta kurslari ishlatilgan.",
                      "Часть расходов пересчитана по курсам старше семи дней на дату операции.",
                    )}
                  </p>
                )}

                <div className="mt-auto flex flex-wrap gap-2 border-t border-border pt-3">
                  <BudgetEditor
                    locale={locale}
                    categories={categories}
                    month={month}
                    defaultCurrency={profile.base_currency}
                    budget={budget}
                  />
                  <BudgetDelete locale={locale} id={budget.id} />
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
