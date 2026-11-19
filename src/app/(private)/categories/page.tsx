import { ArrowUpRight, Tags } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/feedback";
import { PageHeader } from "@/components/ui/page-header";
import { CategoryIcon, categoryName } from "@/features/finance/categories";
import { ArchiveCategory, CategoryEditor } from "@/features/finance/category-controls";
import { getCategories } from "@/features/finance/data";
import { fin } from "@/features/finance/messages";
import type { Category } from "@/features/finance/model";
import { tr, type Locale } from "@/i18n/locales";
import { getWorkspace } from "@/lib/supabase/server";

function CategoryList({
  items,
  title,
  locale,
}: {
  items: Category[];
  title: string;
  locale: Locale;
}) {
  return (
    <section className="panel min-w-0">
      <h2 className="section-title mb-3">{title}</h2>
      {!items.length ? (
        <EmptyState
          icon={Tags}
          title={tr(locale, "No categories", "Toifalar yo‘q", "Нет категорий")}
        />
      ) : (
        <ul className="divide-y divide-border">
          {items.map((category) => (
            <li key={category.id} className="flex min-w-0 items-center gap-2.5 py-2.5">
              <CategoryIcon icon={category.icon} color={category.color} />
              <span className="min-w-0 grow wrap-anywhere text-sm font-medium">
                {categoryName(locale, category)}
              </span>
              <div className="flex shrink-0">
                <Button variant="ghost" size="icon" asChild>
                  <Link
                    href={`/transactions?kind=${category.kind}&category=${category.id}`}
                    title={tr(
                      locale,
                      "View transactions",
                      "Tranzaksiyalarni ko‘rish",
                      "Показать операции",
                    )}
                    aria-label={`${tr(locale, "View transactions", "Tranzaksiyalarni ko‘rish", "Показать операции")} · ${categoryName(locale, category)}`}
                  >
                    <ArrowUpRight size={17} aria-hidden="true" />
                  </Link>
                </Button>
                {!category.archived_at && (
                  <>
                    <CategoryEditor locale={locale} category={category} />
                    <ArchiveCategory locale={locale} category={category} />
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default async function CategoriesPage() {
  const { supabase, user, locale } = await getWorkspace();
  const categories = await getCategories(supabase, user.id);
  const active = categories.filter((category) => !category.archived_at);
  const archived = categories.filter((category) => category.archived_at);
  return (
    <>
      <PageHeader
        title={tr(locale, "Categories", "Toifalar", "Категории")}
        description={tr(
          locale,
          "Group your income and expenses so you can see where money comes from and where it goes.",
          "Pul qayerdan kelishi va qayerga ketishini ko‘rish uchun daromad va xarajatlarni guruhlang.",
          "Группируйте доходы и расходы, чтобы видеть, откуда приходят и куда уходят деньги.",
        )}
        actions={<CategoryEditor locale={locale} />}
      />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <CategoryList
          items={active.filter((category) => category.kind === "expense")}
          title={fin(locale, "expense")}
          locale={locale}
        />
        <CategoryList
          items={active.filter((category) => category.kind === "income")}
          title={fin(locale, "income")}
          locale={locale}
        />
        {archived.length > 0 && (
          <div className="lg:col-span-2">
            <CategoryList items={archived} title={fin(locale, "archived")} locale={locale} />
          </div>
        )}
      </div>
    </>
  );
}
