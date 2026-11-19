import { Download, ListFilter, ReceiptText, Search, Wallet } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/feedback";
import { PageHeader } from "@/components/ui/page-header";
import { categoryName } from "@/features/finance/categories";
import { CsvImport } from "@/features/finance/csv-import";
import { getAccounts, getCategories } from "@/features/finance/data";
import { localDate } from "@/features/finance/format";
import { fin } from "@/features/finance/messages";
import { transactionKinds, type Account, type Category } from "@/features/finance/model";
import { TransactionEditor } from "@/features/finance/transaction-controls";
import {
  transactionFilters,
  transactionQueryString,
  transactionsHref,
  type SearchParams,
  type TransactionFilters,
} from "@/features/finance/transaction-filters";
import { transactionPage } from "@/features/finance/transaction-reader";
import { TransactionTable } from "@/features/finance/transaction-table";
import { tr, type Locale } from "@/i18n/locales";
import { getWorkspace } from "@/lib/supabase/server";

function Filters({
  locale,
  filters,
  accounts,
  categories,
}: {
  locale: Locale;
  filters: TransactionFilters;
  accounts: Account[];
  categories: Category[];
}) {
  return (
    <form method="get" action="/transactions" className="panel grid gap-4">
      <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-[2fr_1fr_1.25fr_1.25fr]">
        <label className="grid min-w-0">
          <span className="field-label">{tr(locale, "Search", "Qidirish", "Поиск")}</span>
          <span className="relative block">
            <Search
              aria-hidden="true"
              size={16}
              className="muted pointer-events-none absolute start-3 top-1/2 -translate-y-1/2"
            />
            <input
              type="search"
              name="q"
              className="field ps-9"
              defaultValue={filters.q}
              maxLength={150}
              placeholder={tr(
                locale,
                "Search descriptions",
                "Tavsiflardan qidirish",
                "Поиск по описанию",
              )}
            />
          </span>
        </label>
        <label className="min-w-0">
          <span className="field-label">{fin(locale, "type")}</span>
          <select name="kind" className="field" defaultValue={filters.kind}>
            <option value="">{tr(locale, "All types", "Barcha turlar", "Все типы")}</option>
            {transactionKinds.map((kind) => (
              <option key={kind} value={kind}>
                {fin(locale, kind)}
              </option>
            ))}
          </select>
        </label>
        <label className="min-w-0">
          <span className="field-label">{fin(locale, "account")}</span>
          <select name="account" className="field" defaultValue={filters.account}>
            <option value="">{tr(locale, "All accounts", "Barcha hisoblar", "Все счета")}</option>
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.name} · {account.currency}
              </option>
            ))}
          </select>
        </label>
        <label className="min-w-0">
          <span className="field-label">{fin(locale, "category")}</span>
          <select name="category" className="field" defaultValue={filters.category}>
            <option value="">
              {tr(locale, "All categories", "Barcha toifalar", "Все категории")}
            </option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {categoryName(locale, category)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto] lg:grid-cols-[minmax(9rem,12rem)_minmax(9rem,12rem)_1fr]">
        <label className="min-w-0">
          <span className="field-label">
            {tr(locale, "From date", "Boshlanish sanasi", "С даты")}
          </span>
          <input type="date" name="from" className="field" defaultValue={filters.from} />
        </label>
        <label className="min-w-0">
          <span className="field-label">{tr(locale, "To date", "Tugash sanasi", "По дату")}</span>
          <input type="date" name="to" className="field" defaultValue={filters.to} />
        </label>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="outline">
            <ListFilter aria-hidden="true" size={16} />
            {tr(locale, "Apply filters", "Filtrlash", "Применить фильтры")}
          </Button>
          <Button asChild variant="ghost">
            <Link href="/transactions">{tr(locale, "Reset", "Tozalash", "Сбросить")}</Link>
          </Button>
        </div>
      </div>
      <input type="hidden" name="sort" value={filters.sort} />
      <input type="hidden" name="dir" value={filters.dir} />
    </form>
  );
}

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const { supabase, user, locale, timezone } = await getWorkspace();
  const raw = await searchParams;
  const filters = transactionFilters(raw);
  const [accounts, categories, page] = await Promise.all([
    getAccounts(supabase, user.id),
    getCategories(supabase, user.id),
    transactionPage(supabase, user.id, filters),
  ]);
  if (!page) redirect(transactionsHref(filters, { page: 1 }));
  const today = localDate(timezone);
  const activeCount = accounts.filter((account) => !account.archived_at).length;
  const newTransfer = raw.new === "transfer" && activeCount > 1;
  const openEditor = raw.new === "1" || newTransfer;
  const exportQuery = transactionQueryString(filters, { page: 1 });
  const filtered = Boolean(
    filters.q || filters.kind || filters.category || filters.account || filters.from || filters.to,
  );
  return (
    <>
      <PageHeader
        title={tr(locale, "Transactions", "Tranzaksiyalar", "Операции")}
        description={tr(
          locale,
          "Record and review income, expenses, and transfers.",
          "Daromad, xarajat va o‘tkazmalarni yozing va ko‘rib chiqing.",
          "Записывайте и просматривайте доходы, расходы и переводы.",
        )}
        actions={
          <>
            {page.total > 0 && (
              <Button variant="outline" asChild>
                <a href={"/api/transactions/csv" + (exportQuery ? "?" + exportQuery : "")}>
                  <Download aria-hidden="true" size={16} />
                  {tr(locale, "Export CSV", "CSV eksporti", "Экспорт CSV")}
                </a>
              </Button>
            )}
            {activeCount > 0 ? (
              <>
                <CsvImport locale={locale} />
                <TransactionEditor
                  key={String(raw.new) + filters.account}
                  locale={locale}
                  accounts={accounts}
                  categories={categories}
                  today={today}
                  initialOpen={openEditor}
                  initialKind={newTransfer ? "transfer" : "expense"}
                  initialAccount={filters.account}
                  closeHref={openEditor ? transactionsHref(filters) : undefined}
                />
              </>
            ) : (
              <Button asChild>
                <Link href="/accounts">
                  <Wallet aria-hidden="true" size={17} />
                  {tr(locale, "Add an account", "Hisob qo‘shish", "Добавить счёт")}
                </Link>
              </Button>
            )}
          </>
        }
      />
      <div className="grid gap-5">
        {accounts.length > 0 && (
          <Filters
            key={transactionsHref(filters)}
            locale={locale}
            filters={filters}
            accounts={accounts}
            categories={categories}
          />
        )}
        {page.rows.length ? (
          <TransactionTable
            accounts={accounts}
            categories={categories}
            filters={filters}
            locale={locale}
            today={today}
            rows={page.rows}
            total={page.total}
          />
        ) : (
          <div className="panel">
            <EmptyState
              icon={ReceiptText}
              title={
                filtered
                  ? tr(
                      locale,
                      "No matching transactions",
                      "Mos tranzaksiyalar yo‘q",
                      "Операции не найдены",
                    )
                  : tr(
                      locale,
                      "No transactions yet",
                      "Hozircha tranzaksiyalar yo‘q",
                      "Операций пока нет",
                    )
              }
              description={
                !activeCount
                  ? tr(
                      locale,
                      "Create an account to start recording transactions.",
                      "Tranzaksiyalarni yozish uchun hisob yarating.",
                      "Создайте счёт, чтобы записывать операции.",
                    )
                  : filtered
                    ? tr(
                        locale,
                        "Try changing the search or date filters.",
                        "Qidiruv yoki sana filtrlarini o‘zgartiring.",
                        "Измените поисковый запрос или период.",
                      )
                    : tr(
                        locale,
                        "Add your first income, expense, or transfer.",
                        "Birinchi daromad, xarajat yoki o‘tkazmangizni qo‘shing.",
                        "Добавьте первый доход, расход или перевод.",
                      )
              }
            />
          </div>
        )}
      </div>
    </>
  );
}
