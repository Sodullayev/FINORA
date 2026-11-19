import type { z } from "zod";
import { toMinorUnits } from "./format";
import type { Account } from "./model";
import { splitTags, type transactionSchema } from "./validation";

type PostingAccount = Pick<Account, "id" | "currency">;

export function transactionPayload(
  values: z.output<typeof transactionSchema>,
  source: PostingAccount,
  destination: PostingAccount | undefined,
) {
  const amount = toMinorUnits(values.amount);
  const transfer = values.kind === "transfer";
  const received = destination
    ? destination.currency === source.currency
      ? amount
      : toMinorUnits(values.received)
    : null;
  if (
    amount === null ||
    amount <= 0 ||
    (transfer && (!destination || received === null || received <= 0))
  ) {
    return null;
  }
  return {
    kind: values.kind,
    account_id: source.id,
    destination_account_id: destination?.id ?? null,
    category_id: transfer ? null : values.categoryId || null,
    currency: source.currency,
    amount_minor: amount,
    destination_currency: destination?.currency ?? null,
    destination_amount_minor: received,
    description: values.description,
    notes: values.notes || null,
    tags: splitTags(values.tags),
    occurred_on: values.date,
  };
}

export type TransactionPayload = NonNullable<ReturnType<typeof transactionPayload>>;
