import type { Metadata } from "next";
import Link from "next/link";
import { Bell, ChevronLeft, ChevronRight, Settings2 } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/feedback";
import { PageHeader } from "@/components/ui/page-header";
import { MarkRead, RemoveNotification } from "@/features/notifications/controls";
import { notificationMessage, type Notification } from "@/features/notifications/message";
import { intlLocale, tr } from "@/i18n/locales";
import { getWorkspace } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getWorkspace();
  return { title: tr(locale, "Notifications", "Bildirishnomalar", "Уведомления") };
}

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; page?: string }>;
}) {
  const [{ supabase, user, locale, timezone }, query] = await Promise.all([
    getWorkspace(),
    searchParams,
  ]);
  const pageSize = 20;
  const onlyUnread = query.view === "unread";
  const requested = Number(query.page);
  const page = Number.isInteger(requested) && requested > 0 && requested < 100_000 ? requested : 1;
  let select = supabase
    .from("notifications")
    .select("id,type,payload,created_at,read_at", { count: "exact" })
    .eq("user_id", user.id);
  if (onlyUnread) select = select.is("read_at", null);
  const result = await select
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range((page - 1) * pageSize, page * pageSize - 1)
    .overrideTypes<Notification[], { merge: false }>();
  if (result.error) throw new Error("Unable to read notifications.");
  const { data: items, count } = result;
  const pages = Math.max(1, Math.ceil((count ?? 0) / pageSize));
  const t = (en: string, uz: string, ru: string) => tr(locale, en, uz, ru);
  const formatter = new Intl.DateTimeFormat(intlLocale(locale), {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: timezone,
  });
  const pageLink = (number: number) =>
    "/notifications?" +
    new URLSearchParams({ view: onlyUnread ? "unread" : "all", page: String(number) });
  return (
    <div className="max-w-5xl">
      <PageHeader
        title={t("Notifications", "Bildirishnomalar", "Уведомления")}
        description={t(
          "Budget, savings, and account activity.",
          "Byudjet, jamg‘arma va hisob faolligi.",
          "Бюджеты, накопления и события по счетам.",
        )}
        actions={
          <>
            <MarkRead locale={locale} />
            <Link
              href="/settings#notification-preferences"
              className={buttonVariants({ variant: "ghost" })}
            >
              <Settings2 size={17} aria-hidden="true" />
              {t("Preferences", "Sozlamalar", "Настройки")}
            </Link>
          </>
        }
      />
      <nav
        className="mb-4 flex flex-wrap gap-2"
        aria-label={t("Notification filter", "Bildirishnoma filtri", "Фильтр уведомлений")}
      >
        <Link
          href="/notifications"
          aria-current={onlyUnread ? undefined : "page"}
          className={buttonVariants({ variant: onlyUnread ? "ghost" : "secondary", size: "sm" })}
        >
          {t("All", "Barchasi", "Все")}
        </Link>
        <Link
          href="/notifications?view=unread"
          aria-current={onlyUnread ? "page" : undefined}
          className={buttonVariants({ variant: onlyUnread ? "secondary" : "ghost", size: "sm" })}
        >
          {t("Unread", "O‘qilmagan", "Непрочитанные")}
        </Link>
      </nav>
      <section className="panel">
        {items.length === 0 ? (
          <EmptyState
            icon={Bell}
            title={
              onlyUnread
                ? t(
                    "No unread notifications",
                    "O‘qilmagan bildirishnoma yo‘q",
                    "Нет непрочитанных уведомлений",
                  )
                : t("No notifications yet", "Bildirishnomalar hali yo‘q", "Уведомлений пока нет")
            }
          />
        ) : (
          <ul className="divide-y divide-border">
            {items.map((item) => {
              const { title, body, icon: Icon, href } = notificationMessage(locale, item);
              return (
                <li
                  className="flex min-w-0 flex-wrap items-start gap-3 py-3.5 sm:flex-nowrap"
                  key={item.id}
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-primary">
                    <Icon aria-hidden="true" size={19} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <Link
                      href={href}
                      className="block font-semibold underline-offset-3 hover:underline"
                    >
                      {title}
                    </Link>
                    {body && <p className="muted mt-1 text-sm wrap-anywhere">{body}</p>}
                    <time className="muted mt-1 block text-xs" dateTime={item.created_at}>
                      {formatter.format(new Date(item.created_at))}
                    </time>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {!item.read_at && <MarkRead id={item.id} locale={locale} />}
                    <RemoveNotification id={item.id} locale={locale} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {(pages > 1 || page > 1) && (
          <nav
            className="mt-3 flex flex-wrap items-center justify-between gap-2"
            aria-label={t("Notification pages", "Bildirishnoma sahifalari", "Страницы уведомлений")}
          >
            {page > 1 ? (
              <Link
                href={pageLink(page - 1)}
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                <ChevronLeft size={15} aria-hidden="true" />
                {t("Previous", "Oldingi", "Назад")}
              </Link>
            ) : (
              <span />
            )}
            {page < pages && (
              <Link
                href={pageLink(page + 1)}
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                {t("Next", "Keyingi", "Далее")}
                <ChevronRight size={15} aria-hidden="true" />
              </Link>
            )}
          </nav>
        )}
      </section>
    </div>
  );
}
