import type { ReactNode } from "react";
import { getLocale } from "next-intl/server";
import { PublicFooter, PublicHeader } from "@/components/layout/public";
import { asLocale } from "@/i18n/locales";

export default async function PublicLayout({ children }: { children: ReactNode }) {
  const locale = asLocale(await getLocale());
  return (
    <div className="public-layout">
      <PublicHeader locale={locale} />
      {children}
      <PublicFooter locale={locale} />
    </div>
  );
}
