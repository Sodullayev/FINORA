"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

export default function WorkspaceError({ reset }: { reset: () => void }) {
  const t = useTranslations("common");
  return (
    <section className="panel empty-state" role="alert">
      <h1 className="section-title">{t("error")}</h1>
      <Button onClick={reset}>{t("retry")}</Button>
    </section>
  );
}
