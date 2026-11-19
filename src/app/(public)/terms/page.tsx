import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { LegalDocument, terms } from "@/features/legal/content";
import { asLocale } from "@/i18n/locales";

export async function generateMetadata(): Promise<Metadata> {
  return { title: terms[asLocale(await getLocale())].title };
}

export default async function TermsPage() {
  return <LegalDocument copy={terms[asLocale(await getLocale())]} href="/privacy" />;
}
