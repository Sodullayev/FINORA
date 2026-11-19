export const currencies = ["UZS", "USD", "EUR"] as const;
export const accountKinds = ["cash", "bank", "debit_card", "savings", "other"] as const;
export const categoryKinds = ["income", "expense"] as const;
export const transactionKinds = ["expense", "income", "transfer"] as const;

export type Currency = (typeof currencies)[number];
export type AccountKind = (typeof accountKinds)[number];
export type CategoryKind = (typeof categoryKinds)[number];
export type TransactionKind = (typeof transactionKinds)[number];
export type Minor = string | number | bigint;

export type Account = {
  id: string;
  name: string;
  kind: AccountKind;
  currency: Currency;
  opening_balance_minor: number;
  archived_at: string | null;
};

export type AccountBalance = Account & { balance_minor: string | number };

export type Category = {
  id: string;
  name: string;
  kind: CategoryKind;
  icon: string;
  color: string;
  default_key: string | null;
  archived_at: string | null;
};

export type TransactionRow = {
  id: string;
  kind: TransactionKind;
  account_id: string;
  destination_account_id: string | null;
  category_id: string | null;
  currency: Currency;
  amount_minor: number;
  destination_currency: Currency | null;
  destination_amount_minor: number | null;
  description: string;
  occurred_on: string;
  notes: string | null;
  tags: string[];
};
