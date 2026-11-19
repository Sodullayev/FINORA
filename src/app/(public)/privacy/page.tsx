import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { LegalDocument, privacy } from "@/features/legal/content";
import { asLocale } from "@/i18n/locales";

export async function generateMetadata(): Promise<Metadata> {
  return { title: privacy[asLocale(await getLocale())].title };
}

export default async function PrivacyPage() {
  return <LegalDocument copy={privacy[asLocale(await getLocale())]} href="/terms" />;
}
