"use client";

import { Archive, Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { tr, type Locale } from "@/i18n/locales";
import { archiveAccount, saveAccount } from "./actions";
import { Confirm, Editor, type Field } from "./editor";
import { fromMinorUnits } from "./format";
import { fin } from "./messages";
import { accountKinds, currencies, type Account, type Currency } from "./model";
import { accountSchema } from "./validation";

export function AccountEditor({
  locale,
  baseCurrency,
  account,
}: {
  locale: Locale;
  baseCurrency: Currency;
  account?: Account;
}) {
  const add = tr(locale, "New account", "Yangi hisob", "Новый счёт");
  const edit = tr(locale, "Edit account", "Hisobni tahrirlash", "Изменить счёт");
  const fields: Field[] = [
    { name: "name", label: fin(locale, "name"), required: true, full: true, maxLength: 100 },
    {
      name: "kind",
      label: fin(locale, "type"),
      type: "select",
      choices: accountKinds.map((value) => ({ value, label: fin(locale, value) })),
      required: true,
    },
    ...(!account
      ? [
          {
            name: "currency",
            label: fin(locale, "currency"),
            type: "select" as const,
            choices: currencies.map((value) => ({ value, label: value })),
            required: true,
          },
        ]
      : []),
    {
      name: "openingBalance",
      label: tr(locale, "Opening balance", "Boshlang‘ich qoldiq", "Начальный баланс"),
      type: "decimal",
      required: true,
      help: tr(
        locale,
        "Balance before any entries in FINORA.",
        "FINORA’ga yozuv kiritishdan oldingi qoldiq.",
        "Баланс до первых записей в FINORA.",
      ),
    },
  ];
  return (
    <Editor
      locale={locale}
      title={account ? edit : add}
      description={tr(
        locale,
        "Set the account name, type, and starting balance.",
        "Hisob nomi, turi va boshlang‘ich qoldig‘ini belgilang.",
        "Укажите название, тип и начальный баланс счёта.",
      )}
      trigger={
        account ? (
          <Button size="icon" variant="ghost" aria-label={edit} title={edit}>
            <Pencil size={17} aria-hidden="true" />
          </Button>
        ) : (
          <Button>
            <Plus size={18} aria-hidden="true" />
            {add}
          </Button>
        )
      }
      defaultValues={{
        name: account?.name ?? "",
        kind: account?.kind ?? "cash",
        currency: account?.currency ?? baseCurrency,
        openingBalance: fromMinorUnits(account?.opening_balance_minor ?? 0),
      }}
      fields={fields}
      schema={accountSchema}
      save={saveAccount.bind(null, account?.id ?? null)}
    />
  );
}

export function ArchiveAccount({ locale, account }: { locale: Locale; account: Account }) {
  const title = tr(locale, "Archive account", "Hisobni arxivlash", "Архивировать счёт");
  return (
    <Confirm
      locale={locale}
      title={title}
      description={tr(
        locale,
        "The account and its transaction history stay available in the archive. Recurring rules linked to this account will pause.",
        "Hisob va uning tranzaksiyalari arxivda saqlanadi. Shu hisobga bog‘langan takroriy qoidalar to‘xtatiladi.",
        "Счёт и его операции сохранятся в архиве. Связанные правила повторения будут приостановлены.",
      )}
      trigger={
        <Button size="icon" variant="ghost" aria-label={title} title={title}>
          <Archive size={17} aria-hidden="true" />
        </Button>
      }
      label={fin(locale, "archive")}
      perform={archiveAccount.bind(null, account.id)}
    />
  );
}
