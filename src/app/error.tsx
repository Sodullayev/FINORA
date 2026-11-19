"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { reset: () => void }) {
  const t = useTranslations("common");
  return (
    <main id="main-content" className="standalone-state">
      <div>
        <h1>{t("error")}</h1>
        <Button onClick={reset}>{t("retry")}</Button>
      </div>
    </main>
  );
}
