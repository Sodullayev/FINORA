import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Brand } from "./brand";
import { LanguageMenu, ThemeToggle } from "./preferences";
import { tr, type Locale } from "@/i18n/locales";

export function PublicHeader({ locale }: { locale: Locale }) {
  return (
    <header className="public-header">
      <div className="public-width public-header-inner">
        <Brand />
        <nav aria-label={tr(locale, "Account", "Hisob", "Аккаунт")}>
          <LanguageMenu locale={locale} />
          <ThemeToggle locale={locale} />
          <Link className="public-signin" href="/login">
            {tr(locale, "Sign in", "Kirish", "Войти")}
          </Link>
          <Link className={buttonVariants({ size: "sm" })} href="/register">
            {tr(locale, "Get started", "Boshlash", "Начать")}
            <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function PublicFooter({ locale }: { locale: Locale }) {
  return (
    <footer className="public-footer">
      <div className="public-width public-footer-inner">
        <Brand />
        <nav aria-label={tr(locale, "Legal", "Huquqiy ma’lumot", "Правовая информация")}>
          <Link href="/privacy">{tr(locale, "Privacy", "Maxfiylik", "Конфиденциальность")}</Link>
          <Link href="/terms">{tr(locale, "Terms", "Shartlar", "Условия")}</Link>
        </nav>
      </div>
    </footer>
  );
}
