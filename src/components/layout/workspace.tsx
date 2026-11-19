"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  ChevronDown,
  ChevronRight,
  Command,
  LockKeyhole,
  LogOut,
  Menu,
  Search,
  X,
} from "lucide-react";
import { Dialog, DropdownMenu } from "radix-ui";
import { useEffect, useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { tr, type Locale } from "@/i18n/locales";
import { cn } from "@/lib/utils";
import { Brand } from "./brand";
import { LanguageMenu, ThemeToggle } from "./preferences";
import { accountNavigation, workspaceNavigation } from "./navigation";

type ShellProps = {
  children: ReactNode;
  locale: Locale;
  name: string;
  email?: string;
  currency: string;
  unread?: number;
  signOut: () => Promise<void>;
  changeLocale?: (locale: string) => Promise<void>;
};

export function Workspace({
  children,
  locale,
  name,
  email,
  currency,
  unread = 0,
  signOut,
  changeLocale,
}: ShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [signingOut, startSignOut] = useTransition();
  const pathname = usePathname();
  const groups = workspaceNavigation(locale);
  const account = accountNavigation(locale);
  const active = [...groups.flatMap((group) => group.links), ...account].find(
    ({ href }) => pathname === href || pathname.startsWith(href + "/"),
  );
  const notificationLabel =
    unread > 0
      ? tr(
          locale,
          `Notifications (${unread} unread)`,
          `Bildirishnomalar (${unread} ta o‘qilmagan)`,
          `Уведомления (непрочитанных: ${unread})`,
        )
      : tr(locale, "Notifications", "Bildirishnomalar", "Уведомления");
  const nameParts = name.trim().split(/\s+/).slice(0, 2);
  const initials = (nameParts.map((part) => Array.from(part)[0]).join("") || "F").toUpperCase();

  useEffect(() => {
    function onShortcut(event: KeyboardEvent) {
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setSearchOpen(true);
      }
    }
    document.addEventListener("keydown", onShortcut);
    return () => document.removeEventListener("keydown", onShortcut);
  }, []);

  return (
    <div className="workspace-layout">
      <aside className="workspace-sidebar">
        <WorkspaceNavigation locale={locale} pathname={pathname} currency={currency} />
      </aside>
      <div className="workspace-body">
        <header className="workspace-topbar">
          <Dialog.Root open={drawerOpen} onOpenChange={setDrawerOpen}>
            <Dialog.Trigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="mobile-menu"
                aria-label={tr(locale, "Open navigation", "Menyuni ochish", "Открыть меню")}
              >
                <Menu size={22} aria-hidden="true" />
              </Button>
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="dialog-overlay" />
              <Dialog.Content className="mobile-drawer">
                <Dialog.Title className="sr-only">
                  {tr(locale, "Workspace navigation", "Ish maydoni menyusi", "Навигация")}
                </Dialog.Title>
                <Dialog.Description className="sr-only">
                  {tr(
                    locale,
                    "Choose a section of your workspace.",
                    "Ish maydoni bo‘limini tanlang.",
                    "Выберите раздел рабочей области.",
                  )}
                </Dialog.Description>
                <WorkspaceNavigation
                  locale={locale}
                  pathname={pathname}
                  currency={currency}
                  onNavigate={() => setDrawerOpen(false)}
                />
                <Dialog.Close asChild>
                  <Button
                    className="drawer-close"
                    variant="ghost"
                    size="icon"
                    aria-label={tr(locale, "Close", "Yopish", "Закрыть")}
                  >
                    <X size={19} />
                  </Button>
                </Dialog.Close>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
          <nav
            aria-label={tr(locale, "Breadcrumb", "Sahifa yo‘li", "Путь страницы")}
            className="breadcrumbs"
          >
            <Link href="/dashboard">
              {tr(locale, "Workspace", "Ish maydoni", "Рабочая область")}
            </Link>
            <ChevronRight size={13} aria-hidden="true" />
            <span aria-current="page">{active?.label ?? "FINORA"}</span>
          </nav>
          <div className="workspace-top-actions">
            <SearchDialog locale={locale} open={searchOpen} setOpen={setSearchOpen} />
            <LanguageMenu locale={locale} persist={changeLocale} />
            <ThemeToggle locale={locale} />
            <Link
              href="/notifications"
              className={cn(
                buttonVariants({ variant: "ghost", size: "icon" }),
                "notification-link",
              )}
              aria-label={notificationLabel}
              title={tr(locale, "Notifications", "Bildirishnomalar", "Уведомления")}
            >
              <Bell size={19} aria-hidden="true" />
              {unread > 0 && <span className="notification-dot" aria-hidden="true" />}
            </Link>
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <Button
                  className="profile-trigger"
                  variant="ghost"
                  aria-label={tr(locale, "Account menu", "Profil menyusi", "Меню аккаунта")}
                >
                  <span className="profile-avatar" aria-hidden="true">
                    {initials}
                  </span>
                  <span className="profile-name">{name}</span>
                  <ChevronDown size={14} className="profile-chevron" aria-hidden="true" />
                </Button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  className="menu-panel profile-menu"
                  align="end"
                  sideOffset={7}
                >
                  <DropdownMenu.Label className="profile-label">
                    <strong>{name}</strong>
                    {email && <span>{email}</span>}
                  </DropdownMenu.Label>
                  <DropdownMenu.Separator className="menu-separator" />
                  {account.map(({ href, label, icon: Icon }) => (
                    <DropdownMenu.Item key={href} className="menu-item" asChild>
                      <Link href={href}>
                        <Icon size={16} aria-hidden="true" />
                        {label}
                      </Link>
                    </DropdownMenu.Item>
                  ))}
                  <DropdownMenu.Separator className="menu-separator" />
                  <DropdownMenu.Item
                    className="menu-item"
                    disabled={signingOut}
                    onSelect={() =>
                      startSignOut(async () => {
                        try {
                          await signOut();
                        } catch {
                          toast.error(
                            tr(
                              locale,
                              "Couldn’t sign out. Try again.",
                              "Chiqib bo‘lmadi. Qayta urining.",
                              "Не удалось выйти. Попробуйте ещё раз.",
                            ),
                          );
                        }
                      })
                    }
                  >
                    <LogOut size={16} aria-hidden="true" />
                    {tr(locale, "Sign out", "Chiqish", "Выйти")}
                  </DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          </div>
        </header>
        <main className="workspace-main" id="main-content">
          {children}
        </main>
      </div>
    </div>
  );
}

function WorkspaceNavigation({
  locale,
  pathname,
  currency,
  onNavigate,
}: {
  locale: Locale;
  pathname: string;
  currency: string;
  onNavigate?: () => void;
}) {
  return (
    <div className="workspace-sidebar-inner">
      <Brand />
      <nav
        className="workspace-links"
        aria-label={tr(locale, "Workspace navigation", "Ish maydoni menyusi", "Навигация")}
      >
        {workspaceNavigation(locale).map((group) => (
          <div key={group.label} className="nav-group">
            <p>{group.label}</p>
            {group.links.map(({ href, label, icon: Icon }) => {
              const active = pathname === href || pathname.startsWith(href + "/");
              return (
                <Link
                  className="workspace-nav-link"
                  href={href}
                  key={href}
                  aria-current={active ? "page" : undefined}
                  onClick={onNavigate}
                >
                  <Icon size={18} aria-hidden="true" />
                  {label}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
      <div className="workspace-sidebar-foot">
        <LockKeyhole size={16} aria-hidden="true" />
        <span>{tr(locale, "Private workspace", "Shaxsiy ish maydoni", "Личная область")}</span>
        <span className="workspace-currency">{currency}</span>
      </div>
    </div>
  );
}

function SearchDialog({
  locale,
  open,
  setOpen,
}: {
  locale: Locale;
  open: boolean;
  setOpen: (open: boolean) => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const searchField = useRef<HTMLInputElement>(null);
  const label = tr(locale, "Search", "Qidirish", "Поиск");
  const description = tr(
    locale,
    "Find a page or search your transactions.",
    "Sahifa yoki tranzaksiyani toping.",
    "Найдите страницу или операцию.",
  );
  const term = query.trim();
  const links = [
    ...workspaceNavigation(locale).flatMap((group) => group.links),
    ...accountNavigation(locale),
  ];
  const results = (
    term ? links.filter((item) => item.label.toLowerCase().includes(term.toLowerCase())) : links
  ).slice(0, 6);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!term) return;
    if (term.length > 160) {
      toast.error(
        tr(
          locale,
          "Use 160 characters or fewer.",
          "160 tagacha belgi kiriting.",
          "Введите не более 160 символов.",
        ),
      );
      return;
    }
    setOpen(false);
    router.push("/transactions?" + new URLSearchParams({ q: term }));
  }

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <Button variant="outline" className="search-trigger" aria-label={label}>
          <Search size={17} aria-hidden="true" />
          <span>{label}</span>
          <kbd aria-hidden="true">
            <Command size={11} />K
          </kbd>
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content
          className="search-dialog"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            searchField.current?.focus();
          }}
        >
          <div className="dialog-heading">
            <Dialog.Title>{label}</Dialog.Title>
            <Dialog.Close asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label={tr(locale, "Close", "Yopish", "Закрыть")}
              >
                <X size={19} />
              </Button>
            </Dialog.Close>
          </div>
          <Dialog.Description className="muted">{description}</Dialog.Description>
          <form onSubmit={submit} className="search-dialog-form">
            <input
              className="field"
              type="search"
              ref={searchField}
              aria-label={label}
              placeholder={label}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              maxLength={160}
            />
            <Button
              type="submit"
              aria-label={tr(
                locale,
                "Search transactions",
                "Tranzaksiyalarni qidirish",
                "Поиск операций",
              )}
            >
              <Search size={17} />
            </Button>
          </form>
          {results.length > 0 && (
            <ul className="search-results">
              {results.map(({ href, label, icon: Icon }) => (
                <li key={href}>
                  <Link href={href} onClick={() => setOpen(false)}>
                    <Icon size={17} aria-hidden="true" />
                    {label}
                    <ChevronRight size={15} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
