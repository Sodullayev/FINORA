import { z } from "zod";
import { currencySchema, dateSchema, positiveAmountSchema } from "@/features/finance/validation";

export const monthSchema = z.string().regex(/^(?!0000)[0-9]{4}-(0[1-9]|1[0-2])$/);

const optionalDate = z.union([dateSchema, z.literal("")]);
const notesSchema = z.string().trim().max(2_000);
const idSchema = z.uuid();

export const budgetSchema = z.object({
  category_id: idSchema,
  currency: currencySchema,
  month: monthSchema,
  amount: positiveAmountSchema,
  warning_percent: z
    .string()
    .trim()
    .regex(/^(100|[1-9][0-9]?)$/),
});

export const goalSchema = z.object({
  name: z.string().trim().min(1).max(100),
  amount: positiveAmountSchema,
  currency: currencySchema,
  target_date: optionalDate,
  description: notesSchema,
});

export const savingsEntrySchema = z.object({
  amount: positiveAmountSchema,
  occurred_on: dateSchema,
  notes: notesSchema,
});
