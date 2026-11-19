"use client";

import {
  createColumnHelper,
  rowPaginationFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import {
  ArrowDown,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUp,
  ArrowUpRight,
  ChevronsUpDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { intlLocale, tr, type Locale } from "@/i18n/locales";
import { categoryName } from "./categories";
import { displayDate, money } from "./format";
import { fin } from "./messages";
import type { Account, Category, TransactionRow } from "./model";
import { DeleteTransaction, TransactionEditor } from "./transaction-controls";
import {
  transactionPageSize,
  transactionsHref,
  type SortField,
  type TransactionFilters,
} from "./transaction-filters";

const features = tableFeatures({ rowPaginationFeature, rowSortingFeature });
const col = createColumnHelper<typeof features, TransactionRow>();
const transactionIcons = { expense: ArrowUpRight, income: ArrowDownLeft, transfer: ArrowLeftRight };

export function TransactionTable({
  accounts,
  categories,
  filters,
  locale,
  today,
  rows,
  total,
}: {
  accounts: Account[];
  categories: Category[];
  filters: TransactionFilters;
  locale: Locale;
  today: string;
  rows: TransactionRow[];
  total: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const columns = useMemo(() => {
    const accountsById = new Map(accounts.map((account) => [account.id, account.name]));
    const categoriesById = new Map(
      categories.map((category) => [category.id, categoryName(locale, category)]),
    );
    return col.columns([
      col.accessor("description", {
        header: fin(locale, "description"),
        cell: ({ row }) => {
          const item = row.original;
          const Icon = transactionIcons[item.kind];
          const tone =
            item.kind === "income"
              ? "bg-income/12 text-income"
              : item.kind === "expense"
                ? "bg-expense/12 text-expense"
                : "bg-primary/12 text-primary";
          return (
            <div className="flex min-w-0 items-start gap-2.5">
              <span className={"grid size-9 shrink-0 place-items-center rounded-xl " + tone}>
                <Icon aria-hidden="true" size={17} />
              </span>
              <div className="min-w-0 pt-0.5">
                <p className="max-w-63 wrap-anywhere font-medium">{item.description}</p>
                {item.notes && (
                  <p title={item.notes} className="muted mt-0.5 max-w-48 truncate text-xs">
                    {item.notes}
                  </p>
                )}
                {item.tags.length > 0 && (
                  <ul
                    aria-label={fin(locale, "tags")}
                    className="mt-1.5 flex max-w-63 flex-wrap gap-1"
                  >
                    {item.tags.map((tag, index) => (
                      <li key={tag + index} className="pill max-w-full wrap-anywhere">
                        {tag}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          );
        },
      }),
      col.accessor("kind", {
        header: fin(locale, "type"),
        cell: ({ getValue }) => (
          <span className="pill whitespace-nowrap">{fin(locale, getValue())}</span>
        ),
      }),
      col.display({
        id: "account",
        header: fin(locale, "account"),
        cell: ({ row }) => {
          const { account_id, destination_account_id } = row.original;
          return (
            <p className="max-w-44 wrap-anywhere">
              {accountsById.get(account_id) ?? "—"}
              {destination_account_id && (
                <>
                  <span aria-hidden="true"> → </span>
                  <span className="sr-only">{tr(locale, " to ", " dan ", " на ")}</span>
                  {accountsById.get(destination_account_id) ?? "—"}
                </>
              )}
            </p>
          );
        },
      }),
      col.display({
        id: "category",
        header: fin(locale, "category"),
        cell: ({ row }) =>
          row.original.category_id ? (categoriesById.get(row.original.category_id) ?? "—") : "—",
      }),
      col.accessor("occurred_on", {
        header: fin(locale, "date"),
        cell: ({ getValue }) => (
          <time dateTime={getValue()} className="whitespace-nowrap">
            {displayDate(locale, getValue())}
          </time>
        ),
      }),
      col.accessor("amount_minor", {
        header: fin(locale, "amount"),
        cell: ({ row }) => {
          const item = row.original;
          const change = item.kind === "expense" ? -item.amount_minor : item.amount_minor;
          return (
            <div className="whitespace-nowrap text-right tabular-nums">
              <p
                className={
                  item.kind === "income"
                    ? "font-semibold text-income"
                    : item.kind === "expense"
                      ? "font-semibold text-expense"
                      : "font-semibold"
                }
              >
                {item.kind === "income" && "+"}
                {money(locale, change, item.currency)}
              </p>
              {item.destination_currency && item.destination_amount_minor !== null && (
                <p className="muted mt-0.5 text-xs">
                  → {money(locale, item.destination_amount_minor, item.destination_currency)}
                </p>
              )}
            </div>
          );
        },
      }),
      col.display({
        id: "actions",
        header: () => (
          <span className="sr-only">{tr(locale, "Actions", "Amallar", "Действия")}</span>
        ),
        cell: ({ row }) => (
          <div className="flex shrink-0 justify-end">
            <TransactionEditor
              locale={locale}
              accounts={accounts}
              categories={categories}
              today={today}
              transaction={row.original}
            />
            <DeleteTransaction locale={locale} id={row.original.id} />
          </div>
        ),
      }),
    ]);
  }, [accounts, categories, locale, today]);

  function navigate(patch: Partial<TransactionFilters>) {
    startTransition(() => router.push(transactionsHref(filters, patch), { scroll: false }));
  }

  const table = useTable({
    features,
    columns,
    data: rows,
    getRowId: (row) => row.id,
    rowCount: total,
    manualPagination: true,
    manualSorting: true,
    enableSortingRemoval: false,
    enableMultiSort: false,
    state: {
      pagination: { pageIndex: filters.page - 1, pageSize: transactionPageSize },
      sorting: [{ id: filters.sort, desc: filters.dir === "desc" }],
    },
    onSortingChange: (updater) => {
      const next = (typeof updater === "function" ? updater(table.state.sorting) : updater)[0];
      if (next) navigate({ sort: next.id as SortField, dir: next.desc ? "desc" : "asc", page: 1 });
    },
    onPaginationChange: (updater) => {
      const next = typeof updater === "function" ? updater(table.state.pagination) : updater;
      navigate({ page: next.pageIndex + 1 });
    },
  });

  const formatter = new Intl.NumberFormat(intlLocale(locale));
  const start = formatter.format((filters.page - 1) * transactionPageSize + 1);
  const end = formatter.format(Math.min(filters.page * transactionPageSize, total));
  const count = formatter.format(total);
  const range = start + "–" + end;
  return (
    <section className="panel min-w-0 p-0 aria-busy:opacity-75" aria-busy={pending}>
      <div
        className="overflow-x-auto rounded-t-[18px]"
        tabIndex={0}
        role="region"
        aria-label={tr(locale, "Transaction table", "Tranzaksiyalar jadvali", "Таблица операций")}
      >
        <table className="w-full min-w-190 border-collapse text-left text-sm">
          <thead className="border-b border-border bg-muted/60">
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => {
                  const sorted = header.column.getIsSorted();
                  const right =
                    header.column.id === "amount_minor" || header.column.id === "actions";
                  const Icon =
                    sorted === "asc" ? ArrowUp : sorted === "desc" ? ArrowDown : ChevronsUpDown;
                  return (
                    <th
                      key={header.id}
                      scope="col"
                      aria-sort={
                        sorted ? (sorted === "asc" ? "ascending" : "descending") : undefined
                      }
                      className={
                        "muted whitespace-nowrap px-4 py-3 text-xs font-semibold " +
                        (right ? "text-right" : "")
                      }
                    >
                      {header.column.getCanSort() ? (
                        <button
                          type="button"
                          className="inline-flex items-center gap-1.5 rounded hover:text-foreground"
                          disabled={pending}
                          onClick={header.column.getToggleSortingHandler()}
                          title={
                            header.column.id === "amount_minor"
                              ? tr(
                                  locale,
                                  "Sort amounts within each currency",
                                  "Summalarni valyutalar bo‘yicha saralash",
                                  "Сортировка сумм внутри каждой валюты",
                                )
                              : undefined
                          }
                        >
                          <table.FlexRender header={header} />
                          <Icon aria-hidden="true" size={13} />
                        </button>
                      ) : (
                        <table.FlexRender header={header} />
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-border">
            {table.getRowModel().rows.map((row) => (
              <tr key={row.id} className="transition-colors hover:bg-muted/38">
                {row.getAllCells().map((cell) => (
                  <td key={cell.id} className="px-4 py-3 align-middle">
                    <table.FlexRender cell={cell} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-3">
        <p className="muted text-xs tabular-nums">
          {tr(locale, `${range} of ${count}`, `${range}, jami ${count} ta`, `${range} из ${count}`)}
        </p>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.previousPage()}
            disabled={pending || !table.getCanPreviousPage()}
          >
            <ChevronLeft aria-hidden="true" size={16} />
            {tr(locale, "Previous", "Avvalgi", "Назад")}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.nextPage()}
            disabled={pending || !table.getCanNextPage()}
          >
            {tr(locale, "Next", "Keyingi", "Далее")}
            <ChevronRight aria-hidden="true" size={16} />
          </Button>
        </div>
      </footer>
    </section>
  );
}
