import { z } from "zod";
import { categoryKinds, type CategoryKind, type Currency } from "@/features/finance/model";
import {
  dateSchema,
  descriptionSchema,
  notesSchema,
  optionalIdSchema,
  positiveAmountSchema,
  tagsSchema,
} from "@/features/finance/validation";

export const cadences = ["daily", "weekly", "monthly", "yearly"] as const;
export type Cadence = (typeof cadences)[number];

export type RecurringRule = {
  id: string;
  kind: CategoryKind;
  account_id: string;
  category_id: string | null;
  currency: Currency;
  amount_minor: number;
  description: string;
  notes: string | null;
  tags: string[];
  cadence: Cadence;
  starts_on: string;
  next_on: string;
  paused: boolean;
};

export const recurringSchema = z.object({
  kind: z.enum(categoryKinds),
  accountId: z.uuid(),
  categoryId: optionalIdSchema,
  amount: positiveAmountSchema,
  description: descriptionSchema,
  notes: notesSchema,
  tags: tagsSchema,
  cadence: z.enum(cadences),
  start: dateSchema,
});
