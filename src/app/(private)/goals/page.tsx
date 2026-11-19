import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, CircleCheck, Target } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/feedback";
import { PageHeader } from "@/components/ui/page-header";
import { displayDate, localDate, money } from "@/features/finance/format";
import { getSavingsActivity, getSavingsGoals } from "@/features/plans/data";
import { GoalArchive, GoalEditor, SavingsEntryEditor } from "@/features/plans/forms";
import { Progress } from "@/features/plans/progress";
import { tr } from "@/i18n/locales";
import { getWorkspace } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getWorkspace();
  return { title: tr(locale, "Savings goals", "Jamg‘arma maqsadlari", "Цели накоплений") };
}

export default async function GoalsPage({
  searchParams,
}: {
  searchParams: Promise<{ archived?: string; activity?: string }>;
}) {
  const [{ supabase, user, profile, locale, timezone }, params] = await Promise.all([
    getWorkspace(),
    searchParams,
  ]);
  const t = (en: string, uz: string, ru: string) => tr(locale, en, uz, ru);
  const today = localDate(timezone);
  const archived = params.archived === "1";
  const allGoals = await getSavingsGoals(supabase, user.id);
  const goals = allGoals.filter((goal) => Boolean(goal.archived_at) === archived);
  const selectedGoal = goals.find((goal) => goal.id === params.activity);
  const entries = selectedGoal ? await getSavingsActivity(supabase, user.id, selectedGoal.id) : [];
  const basePath = archived ? "/goals?archived=1" : "/goals";
  const linkFor = (id: string) =>
    basePath + (archived ? "&" : "?") + "activity=" + id + "#savings-activity";

  return (
    <div className="grid gap-6">
      <PageHeader
        title={t("Savings goals", "Jamg‘arma maqsadlari", "Цели накоплений")}
        description={t(
          "Set targets and record how much you put aside.",
          "Maqsad summalarini belgilang va qancha jamg‘arganingizni qayd eting.",
          "Задавайте цели и записывайте, сколько удалось отложить.",
        )}
        actions={<GoalEditor locale={locale} defaultCurrency={profile.base_currency} />}
      />
      <nav
        className="flex flex-wrap gap-2"
        aria-label={t("Goal status", "Maqsad holati", "Статус целей")}
      >
        <Link
          href="/goals"
          className={buttonVariants({ variant: archived ? "ghost" : "secondary", size: "sm" })}
          aria-current={archived ? undefined : "page"}
        >
          {t("Active", "Faol", "Активные")}
        </Link>
        <Link
          href="/goals?archived=1"
          className={buttonVariants({ variant: archived ? "secondary" : "ghost", size: "sm" })}
          aria-current={archived ? "page" : undefined}
        >
          {t("Archived", "Arxivlangan", "Архив")}
        </Link>
      </nav>
      {goals.length === 0 ? (
        <EmptyState
          icon={Target}
          title={
            archived
              ? t("No archived goals", "Arxivlangan maqsadlar yo‘q", "Нет целей в архиве")
              : t(
                  "No savings goals yet",
                  "Hozircha jamg‘arma maqsadlari yo‘q",
                  "Пока нет целей накоплений",
                )
          }
          description={
            archived
              ? undefined
              : t(
                  "Add a goal for something you want to save for.",
                  "Jamg‘armoqchi bo‘lgan narsangiz uchun maqsad qo‘shing.",
                  "Добавьте цель, на которую хотите накопить.",
                )
          }
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {goals.map((goal) => {
            const saved = BigInt(goal.saved_minor);
            const target = BigInt(goal.target_minor);
            const done = saved >= target;
            const detail = [
              { label: t("Saved", "Jamg‘arildi", "Накоплено"), amount: saved },
              { label: t("Target", "Maqsad", "Цель"), amount: target },
              { label: t("Remaining", "Qoldi", "Осталось"), amount: done ? 0n : target - saved },
            ];
            return (
              <article key={goal.id} className="panel flex min-w-0 flex-col gap-5 p-5">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/12 text-primary">
                    <Target aria-hidden="true" size={20} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="break-words text-lg font-semibold tracking-tight">
                      {goal.name}
                    </h2>
                    {goal.target_date && (
                      <p className="muted flex flex-wrap items-center gap-1.5 text-xs">
                        <CalendarDays size={13} aria-hidden="true" />
                        {t("Target date", "Maqsad sanasi", "Целевая дата")}{" "}
                        <time dateTime={goal.target_date}>
                          {displayDate(locale, goal.target_date)}
                        </time>
                      </p>
                    )}
                  </div>
                  {done && (
                    <span className="pill text-income inline-flex items-center gap-1">
                      <CircleCheck size={13} aria-hidden="true" />
                      {t("Reached", "Erishildi", "Достигнута")}
                    </span>
                  )}
                </div>

                {goal.description && (
                  <p className="muted break-words text-sm">{goal.description}</p>
                )}

                <Progress
                  locale={locale}
                  current={saved}
                  target={target}
                  label={t("Savings progress", "Jamg‘arma jarayoni", "Прогресс накоплений")}
                  tone={done ? "complete" : "normal"}
                />

                <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {detail.map(({ label, amount }) => (
                    <div key={label} className="min-w-0">
                      <dt className="muted text-xs">{label}</dt>
                      <dd className="break-words text-sm font-semibold tabular-nums">
                        {money(locale, amount, goal.currency)}
                      </dd>
                    </div>
                  ))}
                </dl>

                {!archived && (
                  <div className="flex flex-wrap gap-2">
                    <SavingsEntryEditor
                      locale={locale}
                      goal={goal}
                      today={today}
                      kind="contribution"
                    />
                    <SavingsEntryEditor
                      locale={locale}
                      goal={goal}
                      today={today}
                      kind="withdrawal"
                    />
                  </div>
                )}
                <div className="mt-auto flex flex-wrap gap-2 border-t border-border pt-3">
                  <Link
                    className={buttonVariants({ variant: "ghost", size: "sm" })}
                    href={linkFor(goal.id)}
                  >
                    {t("View activity", "Amallarni ko‘rish", "Посмотреть историю")}
                  </Link>
                  {!archived && (
                    <GoalEditor
                      locale={locale}
                      goal={goal}
                      defaultCurrency={profile.base_currency}
                    />
                  )}
                  <GoalArchive locale={locale} goal={goal} />
                </div>
              </article>
            );
          })}
        </div>
      )}

      {selectedGoal && (
        <section id="savings-activity" className="panel grid gap-4 scroll-mt-20 p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="section-title">
                {t(
                  "Recent savings activity",
                  "Jamg‘armaning so‘nggi amallari",
                  "Последние действия",
                )}
              </h2>
              <p className="muted break-words text-sm">{selectedGoal.name}</p>
            </div>
            <Link className={buttonVariants({ variant: "ghost", size: "sm" })} href={basePath}>
              {t("Close", "Yopish", "Закрыть")}
            </Link>
          </div>
          {entries.length === 0 ? (
            <p className="muted text-sm">
              {t(
                "No contributions or withdrawals yet.",
                "Hozircha mablag‘ kiritilmagan yoki yechilmagan.",
                "Пополнений и снятий пока нет.",
              )}
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {entries.map((entry) => {
                const contribution = entry.kind === "contribution";
                const signed = BigInt(entry.amount_minor) * (contribution ? 1n : -1n);
                return (
                  <li key={entry.id} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-semibold">
                        {contribution
                          ? t("Contribution", "Mablag‘ kiritildi", "Пополнение")
                          : t("Withdrawal", "Mablag‘ yechildi", "Снятие")}
                      </p>
                      <time className="muted text-xs" dateTime={entry.occurred_on}>
                        {displayDate(locale, entry.occurred_on)}
                      </time>
                      {entry.notes && <p className="muted break-words text-xs">{entry.notes}</p>}
                    </div>
                    <strong className={contribution ? "text-income" : "text-expense"}>
                      {money(locale, signed, selectedGoal.currency)}
                    </strong>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
