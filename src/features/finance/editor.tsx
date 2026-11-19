"use client";

import { LoaderCircle, X } from "lucide-react";
import { AlertDialog, Dialog } from "radix-ui";
import { useId, useState, type ReactElement } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { InlineError } from "@/components/ui/feedback";
import type { Locale } from "@/i18n/locales";
import { fin, financeIssue, type FinanceLabel, type FinanceReply } from "./messages";

export type Choice = { value: string; label: string };
export type Field = {
  name: string;
  label: string;
  type?: "text" | "select" | "textarea" | "decimal" | "date" | "month" | "color" | "number";
  choices?: Choice[];
  required?: boolean;
  full?: boolean;
  help?: string;
  maxLength?: number;
  min?: number | string;
  max?: number | string;
};
type Values = Record<string, string>;

const overlayClass = "fixed inset-0 z-[80] bg-slate-950/65 backdrop-blur-[2px]";
const modalPosition =
  "fixed left-1/2 top-1/2 z-[81] max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] -translate-1/2 overflow-auto";

export function Editor({
  locale,
  title,
  description,
  trigger,
  fields,
  schema,
  defaultValues,
  save,
  initialOpen = false,
  onClose,
}: {
  locale: Locale;
  title: string;
  description: string;
  trigger: ReactElement;
  fields: Field[] | ((values: Values) => Field[]);
  schema: z.ZodType;
  defaultValues: Values;
  save: (values: unknown) => Promise<FinanceReply>;
  initialOpen?: boolean;
  onClose?: () => void;
}) {
  const [open, setOpen] = useState(initialOpen);
  const [error, setError] = useState<FinanceLabel | null>(null);
  const id = useId();
  const form = useForm<Values>({ defaultValues });
  const values = useWatch({ control: form.control }) as Values;
  const visibleFields = typeof fields === "function" ? fields(values) : fields;
  const pending = form.formState.isSubmitting;

  function changeOpen(nextOpen: boolean) {
    if (pending) return;
    if (nextOpen) {
      form.reset(defaultValues);
      setError(null);
    }
    setOpen(nextOpen);
    if (!nextOpen) onClose?.();
  }

  const submit = form.handleSubmit(async (input) => {
    setError(null);
    for (const field of visibleFields) {
      if (
        field.type === "select" &&
        !field.required &&
        field.choices?.some(({ value }) => value === "") &&
        !field.choices.some(({ value }) => value === input[field.name])
      ) {
        input[field.name] = "";
      }
    }
    const checked = schema.safeParse(input);
    if (!checked.success) {
      for (const [index, issue] of checked.error.issues.entries()) {
        const key = issue.path[0];
        const message = financeIssue(issue.message);
        if (typeof key === "string" && visibleFields.some((field) => field.name === key)) {
          form.setError(key, { message }, { shouldFocus: index === 0 });
        } else {
          setError(message);
        }
      }
      return;
    }
    try {
      const result = await save(checked.data);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setOpen(false);
      toast.success(fin(locale, "saved"));
      onClose?.();
    } catch {
      setError("saveError");
    }
  });

  return (
    <Dialog.Root open={open} onOpenChange={changeOpen}>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className={overlayClass} />
        <Dialog.Content
          className={modalPosition + " panel max-w-[37rem] focus-visible:outline-none"}
        >
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-xl font-semibold tracking-tight">{title}</Dialog.Title>
              <Dialog.Description className="muted mt-1 text-sm leading-relaxed">
                {description}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button
                variant="ghost"
                size="icon"
                className="-my-1 -me-1 shrink-0"
                aria-label={fin(locale, "close")}
                disabled={pending}
              >
                <X aria-hidden="true" size={18} />
              </Button>
            </Dialog.Close>
          </div>
          <form onSubmit={submit} noValidate aria-busy={pending} className="grid gap-5">
            <fieldset disabled={pending} className="grid min-w-0 gap-4 sm:grid-cols-2">
              {visibleFields.map((field) => {
                const inputId = id + "-" + field.name;
                const issue = form.formState.errors[field.name]?.message;
                const describedBy = issue
                  ? inputId + "-error"
                  : field.help
                    ? inputId + "-help"
                    : undefined;
                const props = {
                  ...form.register(field.name, {
                    required: field.required ? "invalid" : undefined,
                  }),
                  id: inputId,
                  className: "field",
                  required: field.required,
                  "aria-invalid": Boolean(issue),
                  "aria-describedby": describedBy,
                };
                return (
                  <div
                    key={field.name}
                    className={field.full ? "min-w-0 sm:col-span-2" : "min-w-0"}
                  >
                    <label htmlFor={inputId} className="field-label">
                      {field.label}
                    </label>
                    {field.type === "select" ? (
                      <select {...props}>
                        {!field.choices?.some(({ value }) => value === "") && (
                          <option value="" disabled>
                            {fin(locale, "choose")}
                          </option>
                        )}
                        {field.choices?.map(({ value, label }) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                    ) : field.type === "textarea" ? (
                      <textarea {...props} rows={3} maxLength={field.maxLength} />
                    ) : (
                      <input
                        {...props}
                        type={field.type === "decimal" ? "text" : (field.type ?? "text")}
                        inputMode={field.type === "decimal" ? "decimal" : undefined}
                        maxLength={field.maxLength}
                        min={field.min}
                        max={field.max}
                      />
                    )}
                    {issue ? (
                      <p id={inputId + "-error"} role="alert" className="mt-1 text-xs text-expense">
                        {fin(locale, financeIssue(issue))}
                      </p>
                    ) : (
                      field.help && (
                        <p id={inputId + "-help"} className="muted mt-1 text-xs">
                          {field.help}
                        </p>
                      )
                    )}
                  </div>
                );
              })}
            </fieldset>
            {error && <InlineError>{fin(locale, error)}</InlineError>}
            <footer className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
              <Dialog.Close asChild>
                <Button variant="outline" disabled={pending}>
                  {fin(locale, "cancel")}
                </Button>
              </Dialog.Close>
              <Button type="submit" disabled={pending}>
                {pending && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />}
                {fin(locale, pending ? "saving" : "save")}
              </Button>
            </footer>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function Confirm({
  locale,
  title,
  description,
  trigger,
  perform,
  label,
}: {
  locale: Locale;
  title: string;
  description: string;
  trigger: ReactElement;
  perform: () => Promise<FinanceReply>;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<FinanceLabel | null>(null);

  async function confirm() {
    setPending(true);
    setError(null);
    try {
      const result = await perform();
      if (result.ok) {
        setOpen(false);
        toast.success(fin(locale, "done"));
      } else {
        setError(result.error);
      }
    } catch {
      setError("saveError");
    } finally {
      setPending(false);
    }
  }

  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!pending) {
          setOpen(next);
          setError(null);
        }
      }}
    >
      <AlertDialog.Trigger asChild>{trigger}</AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className={overlayClass} />
        <AlertDialog.Content
          className={modalPosition + " panel max-w-md focus-visible:outline-none"}
          aria-busy={pending}
        >
          <AlertDialog.Title className="text-xl font-semibold tracking-tight">
            {title}
          </AlertDialog.Title>
          <AlertDialog.Description className="muted mt-2 text-sm leading-relaxed">
            {description}
          </AlertDialog.Description>
          {error && (
            <div className="mt-3">
              <InlineError>{fin(locale, error)}</InlineError>
            </div>
          )}
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <AlertDialog.Cancel asChild>
              <Button variant="outline" disabled={pending}>
                {fin(locale, "cancel")}
              </Button>
            </AlertDialog.Cancel>
            <Button variant="destructive" onClick={confirm} disabled={pending}>
              {pending && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />}
              {label ?? fin(locale, "confirm")}
            </Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
