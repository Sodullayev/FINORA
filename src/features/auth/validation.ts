import { z } from "zod";

export const emailSchema = z
  .email()
  .max(254)
  .transform((value) => value.toLowerCase());
export const passwordSchema = z
  .string()
  .min(12)
  .max(72)
  .refine((value) => new TextEncoder().encode(value).length <= 72);
export const currentPasswordSchema = z.string().min(1).max(72);
export const displayNameSchema = z.string().trim().min(1).max(80);
export const tokenHashSchema = z
  .string()
  .min(20)
  .max(256)
  .regex(/^[A-Za-z0-9_-]+$/);
export const passwordPairSchema = z
  .object({ password: passwordSchema, confirm: z.string() })
  .refine(({ password, confirm }) => password === confirm);
export const signInSchema = z.object({ email: emailSchema, password: currentPasswordSchema });
export const registrationSchema = signInSchema
  .extend({
    name: displayNameSchema,
    password: passwordSchema,
    confirm: z.string(),
  })
  .refine(({ password, confirm }) => password === confirm);
