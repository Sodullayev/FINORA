import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";

export default async function NotFound() {
  const t = await getTranslations("common");
  return (
    <main id="main-content" className="standalone-state">
      <div>
        <h1>{t("notFound")}</h1>
        <Link className={buttonVariants()} href="/">
          {t("home")}
        </Link>
      </div>
    </main>
  );
}
