"use client";

import { Pause, Pencil, Play, Plus, Trash2 } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { categoryName } from "@/features/finance/categories";
import { Confirm, Editor } from "@/features/finance/editor";
import { fromMinorUnits } from "@/features/finance/format";
import { fin } from "@/features/finance/messages";
import { categoryKinds, type Account, type Category } from "@/features/finance/model";
import { tr, type Locale } from "@/i18n/locales";
import { deleteRule, saveRule, setRulePaused } from "./actions";
import { recur } from "./messages";
import { cadences, recurringSchema, type RecurringRule } from "./model";

export function RecurringEditor({
  locale,
  accounts,
  categories,
  today,
  rule,
}: {
  locale: Locale;
  accounts: Account[];
  categories: Category[];
  today: string;
  rule?: RecurringRule;
}) {
  const add = recur(locale, "new");
  const edit = recur(locale, "edit");
  const active = accounts.filter((account) => !account.archived_at);
  return (
    <Editor
      locale={locale}
      title={rule ? edit : add}
      description={recur(locale, "formIntro")}
      trigger={
        rule ? (
          <Button variant="ghost" size="icon" aria-label={edit} title={edit}>
            <Pencil size={17} aria-hidden="true" />
          </Button>
        ) : (
          <Button>
            <Plus size={18} aria-hidden="true" />
            {add}
          </Button>
        )
      }
      fields={(values) => [
        {
          name: "description",
          label: fin(locale, "description"),
          required: true,
          full: true,
          maxLength: 200,
        },
        {
          name: "kind",
          label: fin(locale, "type"),
          type: "select",
          required: true,
          choices: categoryKinds.map((value) => ({ value, label: fin(locale, value) })),
        },
        {
          name: "accountId",
          label: fin(locale, "account"),
          type: "select",
          required: true,
          choices: active.map((account) => ({
            value: account.id,
            label: account.name + " · " + account.currency,
          })),
        },
        {
          name: "categoryId",
          label: fin(locale, "category"),
          type: "select",
          choices: [
            { value: "", label: fin(locale, "none") },
            ...categories
              .filter((category) => category.kind === values.kind && !category.archived_at)
              .map((category) => ({ value: category.id, label: categoryName(locale, category) })),
          ],
        },
        {
          name: "amount",
          label: fin(locale, "amount"),
          type: "decimal",
          required: true,
          help: accounts.find((account) => account.id === values.accountId)?.currency,
        },
        {
          name: "cadence",
          label: recur(locale, "cadence"),
          type: "select",
          required: true,
          choices: cadences.map((value) => ({ value, label: recur(locale, value) })),
        },
        {
          name: "start",
          label: recur(locale, "start"),
          type: "date",
          required: true,
          help: ["monthly", "yearly"].includes(values.cadence)
            ? recur(locale, "startHelp")
            : undefined,
        },
        {
          name: "tags",
          label: fin(locale, "tags"),
          full: true,
          maxLength: 760,
          help: tr(
            locale,
            "Separate tags with commas.",
            "Teglarni vergul bilan ajrating.",
            "Разделяйте теги запятыми.",
          ),
        },
        {
          name: "notes",
          label: fin(locale, "notes"),
          type: "textarea",
          full: true,
          maxLength: 2000,
        },
      ]}
      schema={recurringSchema}
      defaultValues={{
        description: rule?.description ?? "",
        kind: rule?.kind ?? "expense",
        categoryId: rule?.category_id ?? "",
        accountId: rule?.account_id ?? (active.length === 1 ? active[0].id : ""),
        amount: rule ? fromMinorUnits(rule.amount_minor) : "",
        cadence: rule?.cadence ?? "monthly",
        start: rule?.starts_on ?? today,
        notes: rule?.notes ?? "",
        tags: rule?.tags.join(", ") ?? "",
      }}
      save={saveRule.bind(null, rule?.id ?? null)}
    />
  );
}

export function ToggleRecurringRule({ locale, rule }: { locale: Locale; rule: RecurringRule }) {
  const [pending, start] = useTransition();
  const label = recur(locale, rule.paused ? "resume" : "pause");
  const Icon = rule.paused ? Play : Pause;

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={label}
      title={label}
      disabled={pending}
      onClick={() => {
        start(async () => {
          try {
            const reply = await setRulePaused(rule.id, !rule.paused);
            if (reply.ok) toast.success(recur(locale, "saved"));
            else toast.error(fin(locale, reply.error));
          } catch {
            toast.error(fin(locale, "saveError"));
          }
        });
      }}
    >
      <Icon size={17} aria-hidden="true" />
    </Button>
  );
}

export function DeleteRecurringRule({ locale, id }: { locale: Locale; id: string }) {
  const title = recur(locale, "delete");
  return (
    <Confirm
      locale={locale}
      title={title}
      description={recur(locale, "deleteDescription")}
      trigger={
        <Button variant="ghost" size="icon" aria-label={title} title={title}>
          <Trash2 size={17} aria-hidden="true" />
        </Button>
      }
      label={fin(locale, "delete")}
      perform={deleteRule.bind(null, id)}
    />
  );
}
