import { z } from "zod";
import { toMinorUnits } from "./format";
import { accountKinds, categoryKinds, currencies, transactionKinds } from "./model";

export const currencySchema = z.enum(currencies);
export const dateSchema = z.iso.date().refine((date) => !date.startsWith("0000"));
export const optionalIdSchema = z.union([z.literal(""), z.uuid()]);
export const nameSchema = z.string().trim().min(1).max(100);
export const descriptionSchema = z.string().trim().min(1).max(200);
export const notesSchema = z.string().trim().max(2000);
export const amountSchema = z
  .string()
  .refine((value) => toMinorUnits(value) !== null, "invalidAmount");
export const positiveAmountSchema = z
  .string()
  .refine((value) => (toMinorUnits(value) ?? 0) > 0, "invalidAmount");

export function splitTags(input: string) {
  return [
    ...new Set(
      input
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean),
    ),
  ];
}

export const tagsSchema = z
  .string()
  .max(760, "invalidTags")
  .refine((value) => {
    const tags = splitTags(value);
    return tags.length <= 20 && tags.every((tag) => tag.length <= 36);
  }, "invalidTags");

export const accountSchema = z.object({
  name: nameSchema,
  kind: z.enum(accountKinds),
  currency: currencySchema,
  openingBalance: amountSchema,
});

export const categorySchema = z.object({
  name: nameSchema,
  kind: z.enum(categoryKinds),
  icon: z.string().regex(/^[a-z][a-z0-9-]{0,49}$/),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
});

export const transactionSchema = z
  .object({
    kind: z.enum(transactionKinds),
    accountId: z.uuid(),
    destinationId: optionalIdSchema,
    categoryId: optionalIdSchema,
    amount: positiveAmountSchema,
    received: z.string(),
    description: descriptionSchema,
    date: dateSchema,
    notes: notesSchema,
    tags: tagsSchema,
  })
  .superRefine((values, context) => {
    if (values.kind !== "transfer") return;
    if (!values.destinationId || values.destinationId === values.accountId) {
      context.addIssue({ code: "custom", path: ["destinationId"], message: "invalidTransfer" });
    }
    if (values.received && !positiveAmountSchema.safeParse(values.received).success) {
      context.addIssue({ code: "custom", path: ["received"], message: "invalidAmount" });
    }
  });
