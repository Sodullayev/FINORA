"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { tr, type Locale } from "@/i18n/locales";
import { deleteTransaction, saveTransaction } from "./actions";
import { categoryName } from "./categories";
import { Confirm, Editor, type Field } from "./editor";
import { fromMinorUnits } from "./format";
import { fin } from "./messages";
import {
  transactionKinds,
  type Account,
  type Category,
  type TransactionKind,
  type TransactionRow,
} from "./model";
import { transactionSchema } from "./validation";

export function TransactionEditor({
  locale,
  accounts,
  categories,
  today,
  transaction,
  initialOpen,
  initialKind,
  initialAccount,
  closeHref,
}: {
  locale: Locale;
  accounts: Account[];
  categories: Category[];
  today: string;
  transaction?: TransactionRow;
  initialOpen?: boolean;
  initialKind?: TransactionKind;
  initialAccount?: string;
  closeHref?: string;
}) {
  const router = useRouter();
  const add = tr(locale, "New transaction", "Yangi tranzaksiya", "Новая операция");
  const edit = tr(locale, "Edit transaction", "Tranzaksiyani tahrirlash", "Изменить операцию");
  const active = accounts.filter((account) => !account.archived_at);
  const available = (storedId: string | null | undefined) =>
    accounts.filter((account) => !account.archived_at || account.id === storedId);
  const choices = (items: Account[]) =>
    items.map((account) => ({
      value: account.id,
      label:
        account.name +
        " · " +
        account.currency +
        (account.archived_at ? " · " + fin(locale, "archived") : ""),
    }));
  const kinds = transactionKinds.filter(
    (kind) => kind !== "transfer" || active.length > 1 || transaction?.kind === "transfer",
  );
  return (
    <Editor
      locale={locale}
      title={transaction ? edit : add}
      description={tr(
        locale,
        "Record income, an expense, or a transfer between your accounts.",
        "Daromad, xarajat yoki hisoblaringiz orasidagi o‘tkazmani yozing.",
        "Запишите доход, расход или перевод между счетами.",
      )}
      trigger={
        transaction ? (
          <Button size="icon" variant="ghost" aria-label={edit} title={edit}>
            <Pencil size={16} aria-hidden="true" />
          </Button>
        ) : (
          <Button>
            <Plus size={18} aria-hidden="true" />
            {add}
          </Button>
        )
      }
      initialOpen={initialOpen}
      onClose={() => {
        if (closeHref) router.replace(closeHref, { scroll: false });
      }}
      defaultValues={{
        kind: transaction?.kind ?? initialKind ?? "expense",
        accountId:
          transaction?.account_id ??
          active.find((account) => account.id === initialAccount)?.id ??
          (active.length === 1 ? active[0].id : ""),
        destinationId: transaction?.destination_account_id ?? "",
        categoryId: transaction?.category_id ?? "",
        amount: transaction ? fromMinorUnits(transaction.amount_minor) : "",
        received: transaction?.destination_amount_minor
          ? fromMinorUnits(transaction.destination_amount_minor)
          : "",
        description: transaction?.description ?? "",
        date: transaction?.occurred_on ?? today,
        notes: transaction?.notes ?? "",
        tags: transaction?.tags.join(", ") ?? "",
      }}
      fields={(values) => {
        const source = accounts.find((account) => account.id === values.accountId);
        const destination = accounts.find((account) => account.id === values.destinationId);
        const transfer = values.kind === "transfer";
        const sourceChoices = choices(available(transaction?.account_id));
        const destinationChoices = choices(
          available(transaction?.destination_account_id).filter(
            (account) => account.id !== values.accountId,
          ),
        );
        const categoryChoices = categories
          .filter(
            (category) =>
              category.kind === values.kind &&
              (!category.archived_at || category.id === transaction?.category_id),
          )
          .map((category) => ({ value: category.id, label: categoryName(locale, category) }));
        const fields: Field[] = [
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
            choices: kinds.map((value) => ({ value, label: fin(locale, value) })),
            required: true,
          },
          { name: "date", label: fin(locale, "date"), type: "date", required: true },
          {
            name: "accountId",
            label: fin(locale, "account"),
            type: "select",
            choices: sourceChoices,
            required: true,
          },
          {
            name: "amount",
            label: fin(locale, "amount"),
            type: "decimal",
            required: true,
            help: source?.currency,
          },
        ];
        if (transfer) {
          fields.push({
            name: "destinationId",
            label: tr(locale, "Destination account", "Qabul qiluvchi hisob", "Счёт зачисления"),
            type: "select",
            choices: destinationChoices,
            required: true,
          });
          if (source && destination && source.currency !== destination.currency) {
            fields.push({
              name: "received",
              label: tr(locale, "Received amount", "Qabul qilingan summa", "Сумма зачисления"),
              type: "decimal",
              required: true,
              help: destination.currency,
            });
          }
        } else {
          fields.push({
            name: "categoryId",
            label: fin(locale, "category"),
            type: "select",
            choices: [{ value: "", label: fin(locale, "none") }, ...categoryChoices],
            full: true,
          });
        }
        fields.push(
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
        );
        return fields;
      }}
      schema={transactionSchema}
      save={saveTransaction.bind(null, transaction?.id ?? null)}
    />
  );
}

export function DeleteTransaction({ locale, id }: { locale: Locale; id: string }) {
  const label = tr(locale, "Delete transaction", "Tranzaksiyani o‘chirish", "Удалить операцию");
  return (
    <Confirm
      locale={locale}
      title={label}
      description={tr(
        locale,
        "The entry will be removed and the affected balances and totals will update.",
        "Yozuv o‘chiriladi, tegishli qoldiq va jamilar yangilanadi.",
        "Запись будет удалена, а связанные балансы и итоги обновятся.",
      )}
      trigger={
        <Button size="icon" variant="ghost" aria-label={label} title={label}>
          <Trash2 size={16} aria-hidden="true" />
        </Button>
      }
      label={fin(locale, "delete")}
      perform={deleteTransaction.bind(null, id)}
    />
  );
}
