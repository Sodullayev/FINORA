"use client";

import {
  Archive,
  ArchiveRestore,
  ArrowDownLeft,
  ArrowUpRight,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { categoryName } from "@/features/finance/categories";
import { Confirm, Editor, type Field } from "@/features/finance/editor";
import { fromMinorUnits } from "@/features/finance/format";
import { fin } from "@/features/finance/messages";
import { currencies, type Category, type Currency } from "@/features/finance/model";
import { tr, type Locale } from "@/i18n/locales";
import { archiveGoal, deleteBudget, recordSavings, saveBudget, saveGoal } from "./actions";
import type { BudgetStatus, SavingsGoal } from "./data";
import { budgetSchema, goalSchema, savingsEntrySchema } from "./schema";

const currencyChoices = currencies.map((currency) => ({ value: currency, label: currency }));

export function BudgetEditor({
  locale,
  categories,
  defaultCurrency,
  month,
  budget,
}: {
  locale: Locale;
  categories: Category[];
  defaultCurrency: Currency;
  month: string;
  budget?: BudgetStatus;
}) {
  const t = (en: string, uz: string, ru: string) => tr(locale, en, uz, ru);
  const options = categories.filter(
    (category) =>
      category.kind === "expense" && (!category.archived_at || category.id === budget?.category_id),
  );
  const title = budget
    ? t("Edit budget", "Byudjetni tahrirlash", "Изменить бюджет")
    : t("New budget", "Yangi byudjet", "Новый бюджет");
  const fields: Field[] = [
    {
      name: "category_id",
      label: fin(locale, "category"),
      type: "select",
      required: true,
      choices: options.map((category) => ({
        value: category.id,
        label: categoryName(locale, category),
      })),
    },
    {
      name: "month",
      label: t("Month", "Oy", "Месяц"),
      type: "month",
      required: true,
    },
    {
      name: "amount",
      label: t("Spending limit", "Xarajat limiti", "Лимит расходов"),
      type: "decimal",
      required: true,
    },
    {
      name: "currency",
      label: fin(locale, "currency"),
      type: "select",
      choices: currencyChoices,
      required: true,
    },
    {
      name: "warning_percent",
      label: t("Warning threshold (%)", "Ogohlantirish chegarasi (%)", "Порог предупреждения (%)"),
      type: "number",
      min: 1,
      max: 100,
      required: true,
      full: true,
      help: t(
        "FINORA alerts you when spending reaches this percentage of the limit.",
        "Xarajatlar limitning shu foiziga yetganda FINORA sizni ogohlantiradi.",
        "FINORA предупредит, когда расходы достигнут этого процента от лимита.",
      ),
    },
  ];
  return (
    <Editor
      locale={locale}
      title={title}
      description={t(
        "Plan one spending limit per category and month.",
        "Har bir toifa va oy uchun bitta xarajat limitini belgilang.",
        "Установите один лимит расходов на категорию и месяц.",
      )}
      trigger={
        <Button
          variant={budget ? "outline" : "default"}
          size={budget ? "sm" : "default"}
          disabled={!options.length}
        >
          {budget ? <Pencil size={15} aria-hidden="true" /> : <Plus size={17} aria-hidden="true" />}
          {budget ? fin(locale, "edit") : title}
        </Button>
      }
      fields={fields}
      schema={budgetSchema}
      defaultValues={{
        category_id: budget?.category_id ?? "",
        currency: budget?.currency ?? defaultCurrency,
        month: budget?.month.slice(0, 7) ?? month,
        amount: budget ? fromMinorUnits(budget.limit_minor) : "",
        warning_percent: budget?.warning_percent.toString() ?? "80",
      }}
      save={saveBudget.bind(null, budget?.id ?? null)}
    />
  );
}

export function BudgetDelete({ locale, id }: { locale: Locale; id: string }) {
  return (
    <Confirm
      locale={locale}
      title={tr(locale, "Delete budget?", "Byudjet o‘chirilsinmi?", "Удалить бюджет?")}
      description={tr(
        locale,
        "This removes the monthly spending limit for this category.",
        "Bu toifa uchun oylik xarajat limiti o‘chiriladi.",
        "Месячный лимит для этой категории будет удалён.",
      )}
      trigger={
        <Button variant="ghost" size="sm">
          <Trash2 size={15} aria-hidden="true" />
          {fin(locale, "delete")}
        </Button>
      }
      perform={deleteBudget.bind(null, id)}
      label={fin(locale, "delete")}
    />
  );
}

export function GoalEditor({
  locale,
  defaultCurrency,
  goal,
}: {
  locale: Locale;
  defaultCurrency: Currency;
  goal?: SavingsGoal;
}) {
  const t = (en: string, uz: string, ru: string) => tr(locale, en, uz, ru);
  const title = goal
    ? t("Edit savings goal", "Jamg‘arma maqsadini tahrirlash", "Изменить цель накоплений")
    : t("New savings goal", "Yangi jamg‘arma maqsadi", "Новая цель накоплений");
  const fields: Field[] = [
    {
      name: "name",
      label: t("Goal name", "Maqsad nomi", "Название цели"),
      required: true,
      maxLength: 100,
      full: true,
    },
    {
      name: "amount",
      label: t("Target amount", "Maqsad summasi", "Целевая сумма"),
      type: "decimal",
      required: true,
    },
    {
      name: "currency",
      label: fin(locale, "currency"),
      type: "select",
      choices: goal ? [{ value: goal.currency, label: goal.currency }] : currencyChoices,
      required: true,
    },
    {
      name: "target_date",
      label: t("Target date", "Maqsad sanasi", "Целевая дата"),
      type: "date",
      full: true,
    },
    {
      name: "description",
      label: fin(locale, "description"),
      type: "textarea",
      maxLength: 2_000,
      full: true,
    },
  ];
  return (
    <Editor
      locale={locale}
      title={title}
      description={t(
        "Set a target to track your contributions and withdrawals.",
        "Kiritilgan va yechilgan mablag‘larni kuzatish uchun maqsad summasini belgilang.",
        "Укажите цель, чтобы отслеживать пополнения и снятия.",
      )}
      trigger={
        <Button variant={goal ? "ghost" : "default"} size={goal ? "sm" : "default"}>
          {goal ? <Pencil size={15} aria-hidden="true" /> : <Plus size={17} aria-hidden="true" />}
          {goal ? fin(locale, "edit") : title}
        </Button>
      }
      fields={fields}
      schema={goalSchema}
      defaultValues={{
        name: goal?.name ?? "",
        amount: goal ? fromMinorUnits(goal.target_minor) : "",
        currency: goal?.currency ?? defaultCurrency,
        target_date: goal?.target_date ?? "",
        description: goal?.description ?? "",
      }}
      save={saveGoal.bind(null, goal?.id ?? null)}
    />
  );
}

export function GoalArchive({ locale, goal }: { locale: Locale; goal: SavingsGoal }) {
  const t = (en: string, uz: string, ru: string) => tr(locale, en, uz, ru);
  const archive = !goal.archived_at;
  const label = archive ? fin(locale, "archive") : t("Restore", "Tiklash", "Восстановить");
  return (
    <Confirm
      locale={locale}
      title={
        archive
          ? t("Archive savings goal?", "Jamg‘arma maqsadi arxivlansinmi?", "Архивировать цель?")
          : t("Restore savings goal?", "Jamg‘arma maqsadi tiklansinmi?", "Восстановить цель?")
      }
      description={
        archive
          ? t(
              "Open the archive to review this goal and its activity.",
              "Bu maqsad va amallarini ko‘rish uchun arxivni oching.",
              "Откройте архив, чтобы просмотреть цель и её историю.",
            )
          : t(
              "Return this goal to your active list and resume tracking savings.",
              "Maqsadni faol ro‘yxatga qaytaring va jamg‘armani kuzatishda davom eting.",
              "Верните цель в активный список, чтобы продолжить учёт накоплений.",
            )
      }
      trigger={
        <Button variant="ghost" size="sm">
          {archive ? (
            <Archive size={15} aria-hidden="true" />
          ) : (
            <ArchiveRestore size={15} aria-hidden="true" />
          )}
          {label}
        </Button>
      }
      perform={archiveGoal.bind(null, goal.id, archive)}
      label={label}
    />
  );
}

export function SavingsEntryEditor({
  locale,
  goal,
  today,
  kind,
}: {
  locale: Locale;
  goal: SavingsGoal;
  today: string;
  kind: "contribution" | "withdrawal";
}) {
  const t = (en: string, uz: string, ru: string) => tr(locale, en, uz, ru);
  const contribution = kind === "contribution";
  const title = contribution
    ? t("Record contribution", "Mablag‘ kiritishni qayd etish", "Записать пополнение")
    : t("Record withdrawal", "Mablag‘ yechishni qayd etish", "Записать снятие");
  return (
    <Editor
      locale={locale}
      title={title}
      description={t(
        "Record savings activity in the goal ledger. To move funds between accounts, use Transfers in Transactions.",
        "Jamg‘arma amallarini maqsad daftarida qayd eting. Hisoblar orasida pul o‘tkazish uchun Tranzaksiyalardagi O‘tkazmadan foydalaning.",
        "Записывайте накопления в истории цели. Чтобы переместить деньги между счетами, создайте перевод в разделе «Операции».",
      )}
      trigger={
        <Button
          variant={contribution ? "secondary" : "outline"}
          size="sm"
          disabled={!contribution && BigInt(goal.saved_minor) === 0n}
        >
          {contribution ? (
            <ArrowDownLeft size={15} aria-hidden="true" />
          ) : (
            <ArrowUpRight size={15} aria-hidden="true" />
          )}
          {title}
        </Button>
      }
      fields={[
        {
          name: "amount",
          label: fin(locale, "amount") + " (" + goal.currency + ")",
          type: "decimal",
          required: true,
        },
        {
          name: "occurred_on",
          label: fin(locale, "date"),
          type: "date",
          max: today,
          required: true,
        },
        {
          name: "notes",
          label: fin(locale, "notes"),
          type: "textarea",
          maxLength: 2_000,
          full: true,
        },
      ]}
      schema={savingsEntrySchema}
      defaultValues={{ amount: "", occurred_on: today, notes: "" }}
      save={recordSavings.bind(null, goal.id, kind)}
    />
  );
}
