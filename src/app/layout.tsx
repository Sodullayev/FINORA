import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { GeistSans } from "geist/font/sans";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { readTheme, themeCookie } from "@/features/settings/theme";
import { Providers } from "@/components/layout/providers";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "FINORA", template: "%s · FINORA" },
  description: "A private workspace for your accounts, spending, budgets, and savings.",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [locale, t] = await Promise.all([getLocale(), getTranslations("common")]);
  const [requestHeaders, store] = await Promise.all([headers(), cookies()]);
  const nonce = requestHeaders.get("x-nonce") ?? undefined;
  const persistedTheme = readTheme(store.get(themeCookie)?.value);
  return (
    <html lang={locale} suppressHydrationWarning data-scroll-behavior="smooth">
      <body className={GeistSans.variable}>
        <NextIntlClientProvider>
          <Providers nonce={nonce} persistedTheme={persistedTheme}>
            <a className="skip-link" href="#main-content">
              {t("skip")}
            </a>
            {children}
          </Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
