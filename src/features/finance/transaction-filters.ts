import { z } from "zod";
import { transactionKinds } from "./model";
import { dateSchema } from "./validation";

export const transactionPageSize = 20;
export const sortFields = ["occurred_on", "description", "kind", "amount_minor"] as const;
export type SortField = (typeof sortFields)[number];
export type SearchParams = Record<string, string | string[] | undefined>;

export function transactionFilters(search: SearchParams) {
  function read(key: string): string {
    return typeof search[key] === "string" ? search[key] : "";
  }
  const date = (key: string) => dateSchema.safeParse(read(key)).data ?? "";
  const uuid = (key: string) => z.uuid().safeParse(read(key)).data ?? "";
  const page = Number(read("page"));
  return {
    q: read("q").trim().slice(0, 150),
    kind: z.enum(transactionKinds).safeParse(read("kind")).data ?? "",
    account: uuid("account"),
    category: uuid("category"),
    from: date("from"),
    to: date("to"),
    sort: z.enum(sortFields).safeParse(read("sort")).data ?? "occurred_on",
    dir: read("dir") === "asc" ? ("asc" as const) : ("desc" as const),
    page: Number.isSafeInteger(page) && page > 0 && page <= 1_000_000 ? page : 1,
  };
}

export type TransactionFilters = ReturnType<typeof transactionFilters>;

export function transactionQueryString(
  filters: TransactionFilters,
  patch: Partial<TransactionFilters> = {},
) {
  const values = { ...filters, ...patch };
  const params = new URLSearchParams();
  for (const key of ["q", "kind", "account", "category", "from", "to"] as const) {
    if (values[key]) params.set(key, values[key]);
  }
  if (values.sort !== "occurred_on") params.set("sort", values.sort);
  if (values.dir !== "desc") params.set("dir", values.dir);
  if (values.page > 1) params.set("page", String(values.page));
  return params.toString();
}

export function transactionsHref(
  filters: TransactionFilters,
  patch: Partial<TransactionFilters> = {},
) {
  const query = transactionQueryString(filters, patch);
  return query ? "/transactions?" + query : "/transactions";
}
