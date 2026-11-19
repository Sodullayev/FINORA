"use client";

import { Check, CheckCheck, Trash2 } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Confirm } from "@/features/finance/editor";
import { fin } from "@/features/finance/messages";
import { tr, type Locale } from "@/i18n/locales";
import { deleteNotification, markNotificationRead } from "./actions";

export function MarkRead({ id, locale }: { id?: string; locale: Locale }) {
  const [pending, startTransition] = useTransition();
  const label = id
    ? tr(locale, "Mark as read", "O‘qilgan deb belgilash", "Отметить как прочитанное")
    : tr(
        locale,
        "Mark all as read",
        "Barchasini o‘qilgan deb belgilash",
        "Отметить все прочитанными",
      );
  const Icon = id ? Check : CheckCheck;
  return (
    <Button
      variant={id ? "ghost" : "outline"}
      size={id ? "icon" : "default"}
      aria-label={label}
      title={label}
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          try {
            const result = await markNotificationRead(id);
            if (!result.ok) toast.error(fin(locale, result.error));
          } catch {
            toast.error(fin(locale, "saveError"));
          }
        })
      }
    >
      <Icon size={17} aria-hidden="true" />
      {!id && label}
    </Button>
  );
}

export function RemoveNotification({ id, locale }: { id: string; locale: Locale }) {
  const label = tr(
    locale,
    "Delete notification",
    "Bildirishnomani o‘chirish",
    "Удалить уведомление",
  );
  return (
    <Confirm
      locale={locale}
      title={label}
      description={tr(
        locale,
        "Remove this message from your notifications?",
        "Bu xabar bildirishnomalardan olib tashlansinmi?",
        "Удалить это сообщение из уведомлений?",
      )}
      trigger={
        <Button variant="ghost" size="icon" aria-label={label} title={label}>
          <Trash2 size={16} aria-hidden="true" />
        </Button>
      }
      perform={deleteNotification.bind(null, id)}
      label={fin(locale, "delete")}
    />
  );
}
