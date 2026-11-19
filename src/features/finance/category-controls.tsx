"use client";

import { Archive, Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { tr, type Locale } from "@/i18n/locales";
import { archiveCategory, saveCategory } from "./actions";
import { iconChoices } from "./categories";
import { Confirm, Editor, type Field } from "./editor";
import { fin } from "./messages";
import { categoryKinds, type Category } from "./model";
import { categorySchema } from "./validation";

export function CategoryEditor({ locale, category }: { locale: Locale; category?: Category }) {
  const add = tr(locale, "New category", "Yangi toifa", "Новая категория");
  const edit = tr(locale, "Edit category", "Toifani tahrirlash", "Изменить категорию");
  const icon = category?.icon ?? "ellipsis";
  const icons = iconChoices(locale);
  if (!icons.some(({ value }) => value === icon)) icons.push({ value: icon, label: icon });
  const fields: Field[] = [
    { name: "name", label: fin(locale, "name"), required: true, full: true, maxLength: 100 },
    ...(!category
      ? [
          {
            name: "kind",
            label: fin(locale, "type"),
            type: "select" as const,
            choices: categoryKinds.map((value) => ({ value, label: fin(locale, value) })),
            required: true,
          },
        ]
      : []),
    {
      name: "icon",
      label: tr(locale, "Icon", "Belgi", "Значок"),
      type: "select",
      choices: icons,
      required: true,
    },
    { name: "color", label: tr(locale, "Color", "Rang", "Цвет"), type: "color", required: true },
  ];
  return (
    <Editor
      locale={locale}
      title={category ? edit : add}
      description={tr(
        locale,
        "Use a name, icon, and color to recognize this category in your ledger.",
        "Tranzaksiyalar ro‘yxatida bu toifani tanish uchun nom, belgi va rang belgilang.",
        "Укажите название, значок и цвет, чтобы узнавать категорию в списке операций.",
      )}
      trigger={
        category ? (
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
      defaultValues={{
        name: category?.name ?? "",
        kind: category?.kind ?? "expense",
        icon,
        color: category?.color ?? "#8b5cf6",
      }}
      fields={fields}
      schema={categorySchema}
      save={saveCategory.bind(null, category?.id ?? null)}
    />
  );
}

export function ArchiveCategory({ locale, category }: { locale: Locale; category: Category }) {
  const title = tr(locale, "Archive category", "Toifani arxivlash", "Архивировать категорию");
  return (
    <Confirm
      locale={locale}
      title={title}
      description={tr(
        locale,
        "Existing transactions and budgets keep this category. Recurring rules linked to it will pause.",
        "Mavjud tranzaksiyalar va budjetlarda toifa saqlanadi. Unga bog‘langan takroriy qoidalar to‘xtatiladi.",
        "Категория сохранится в существующих операциях и бюджетах. Связанные правила повторения будут приостановлены.",
      )}
      trigger={
        <Button size="icon" variant="ghost" aria-label={title} title={title}>
          <Archive size={16} aria-hidden="true" />
        </Button>
      }
      label={fin(locale, "archive")}
      perform={archiveCategory.bind(null, category.id)}
    />
  );
}
