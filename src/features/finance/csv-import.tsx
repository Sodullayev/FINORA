"use client";

import { Download, LoaderCircle, Upload, X } from "lucide-react";
import { Dialog } from "radix-ui";
import { useActionState, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { InlineError } from "@/components/ui/feedback";
import { tr, type Locale } from "@/i18n/locales";
import { csvImportCopy } from "./csv-messages";
import { importTransactionsCsv } from "./csv-action";
import { fin } from "./messages";

export function CsvImport({ locale }: { locale: Locale }) {
  const [open, setOpen] = useState(false);
  const label = tr(locale, "Import CSV", "CSV importi", "Импорт CSV");
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <Button variant="outline">
          <Upload size={16} aria-hidden="true" />
          {label}
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[80] bg-slate-950/65 backdrop-blur-[2px]" />
        <Dialog.Content className="panel fixed left-1/2 top-1/2 z-[81] grid max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[36rem] -translate-1/2 gap-4 overflow-auto">
          <div className="flex items-start justify-between gap-3">
            <div>
              <Dialog.Title className="text-xl font-semibold tracking-tight">{label}</Dialog.Title>
              <Dialog.Description className="muted mt-1 text-sm">
                {csvImportCopy(locale, "description")}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label={fin(locale, "close")}>
                <X size={18} aria-hidden="true" />
              </Button>
            </Dialog.Close>
          </div>
          <details className="rounded-xl border border-border px-3 py-2.5 text-sm">
            <summary className="cursor-pointer font-medium">
              {csvImportCopy(locale, "requirements")}
            </summary>
            <p className="muted mt-2 leading-relaxed">{csvImportCopy(locale, "contract")}</p>
            <p className="muted mt-2 leading-relaxed">{csvImportCopy(locale, "optional")}</p>
            <p className="muted mt-2 leading-relaxed">{csvImportCopy(locale, "transfer")}</p>
          </details>
          <div>
            <Button variant="ghost" size="sm" asChild>
              <a href="/api/transactions/csv?template=1">
                <Download size={16} aria-hidden="true" />
                {csvImportCopy(locale, "template")}
              </a>
            </Button>
          </div>
          <CsvUploadForm locale={locale} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function CsvUploadForm({ locale }: { locale: Locale }) {
  const [state, action, pending] = useActionState(importTransactionsCsv, { status: "idle" });
  const inputId = useId();
  return (
    <form action={action} className="grid gap-4 border-t border-border pt-4" aria-busy={pending}>
      <div className="min-w-0">
        <label htmlFor={inputId} className="field-label">
          {csvImportCopy(locale, "fileLabel")}
        </label>
        <input
          name="csv"
          id={inputId}
          type="file"
          accept=".csv,text/csv"
          required
          disabled={pending}
          className="field file:me-2 file:text-foreground"
        />
      </div>
      {state.status === "error" && (
        <InlineError>{csvImportCopy(locale, state.reason, state.row)}</InlineError>
      )}
      {state.status === "success" && (
        <p
          role="status"
          className="rounded-xl border border-income/25 bg-income/8 px-3 py-2.5 text-sm"
        >
          {tr(
            locale,
            `Imported ${state.added}. Skipped ${state.skipped} matching entries.`,
            `${state.added} ta import qilindi. Mos kelgan ${state.skipped} ta yozuv o‘tkazib yuborildi.`,
            `Импортировано: ${state.added}. Совпадающих записей пропущено: ${state.skipped}.`,
          )}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Dialog.Close asChild>
          <Button variant="outline" disabled={pending}>
            {fin(locale, "close")}
          </Button>
        </Dialog.Close>
        <Button type="submit" disabled={pending}>
          {pending ? (
            <LoaderCircle size={16} aria-hidden="true" className="animate-spin" />
          ) : (
            <Upload size={16} aria-hidden="true" />
          )}
          {csvImportCopy(locale, pending ? "importing" : "submit")}
        </Button>
      </div>
    </form>
  );
}
