"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import type { AuthState } from "@/components/forms/auth-card";
import { tr } from "@/i18n/locales";
import { createAdminClient, createIsolatedAuthClient } from "@/lib/supabase/admin";
import { getWorkspace } from "@/lib/supabase/server";
import { clearSessionCookies } from "./session";
import { currentPasswordSchema, displayNameSchema, passwordPairSchema } from "./validation";

export async function updateProfile(_prior: AuthState, form: FormData): Promise<AuthState> {
  const { supabase, user, locale } = await getWorkspace();
  const name = displayNameSchema.safeParse(form.get("name"));
  if (!name.success)
    return {
      error: tr(
        locale,
        "Enter a name between 1 and 80 characters.",
        "1–80 belgidan iborat ism kiriting.",
        "Введите имя длиной от 1 до 80 символов.",
      ),
    };
  const { error } = await supabase
    .from("profiles")
    .update({ display_name: name.data })
    .eq("id", user.id);
  if (error)
    return {
      error: tr(
        locale,
        "Couldn’t save your profile.",
        "Profilni saqlab bo‘lmadi.",
        "Не удалось сохранить профиль.",
      ),
    };
  revalidatePath("/", "layout");
  return { notice: tr(locale, "Profile saved.", "Profil saqlandi.", "Профиль сохранён.") };
}

async function verifyCurrentPassword(user: User, password: string) {
  if (!user.email) return false;
  const verifier = createIsolatedAuthClient();
  const { data, error } = await verifier.auth.signInWithPassword({
    email: user.email,
    password,
  });
  if (error || !data.user) return false;
  const confirmed = data.user.id === user.id;
  const revocation = await verifier.auth.signOut({ scope: "local" });
  if (revocation.error)
    console.warn("FINORA password verification session cleanup failed", revocation.error.code);
  return confirmed;
}

export async function changePassword(_prior: AuthState, form: FormData): Promise<AuthState> {
  const { supabase, locale, user } = await getWorkspace();
  const values = passwordPairSchema.safeParse(Object.fromEntries(form));
  if (!values.success)
    return {
      error: tr(
        locale,
        "Enter matching passwords of at least 12 characters.",
        "Kamida 12 belgidan iborat bir xil parollarni kiriting.",
        "Введите одинаковые пароли длиной от 12 символов.",
      ),
    };
  const currentPassword = currentPasswordSchema.safeParse(form.get("current-password"));
  const { data } = await supabase.auth.getUser();
  if (
    data.user?.id !== user.id ||
    !currentPassword.success ||
    !(await verifyCurrentPassword(data.user, currentPassword.data))
  ) {
    return {
      error: tr(
        locale,
        "Couldn’t verify your current password.",
        "Joriy parolni tasdiqlab bo‘lmadi.",
        "Не удалось проверить текущий пароль.",
      ),
    };
  }
  const { error } = await supabase.auth.updateUser({
    current_password: currentPassword.data,
    password: values.data.password,
  });
  if (error)
    return {
      error: tr(
        locale,
        "Couldn’t update your password. Try a different one.",
        "Parolni yangilab bo‘lmadi. Boshqa parolni sinab ko‘ring.",
        "Не удалось сменить пароль. Попробуйте другой.",
      ),
    };
  const revocation = await supabase.auth.signOut({ scope: "global" });
  if (revocation.error) console.warn("FINORA session revocation failed", revocation.error.code);
  await clearSessionCookies();
  redirect("/login?status=changed");
}

export async function deleteAccount(_prior: AuthState, form: FormData): Promise<AuthState> {
  const { supabase, user, locale } = await getWorkspace();
  if (form.get("confirmation") !== "FINORA")
    return {
      error: tr(
        locale,
        "Type FINORA to confirm deletion.",
        "O‘chirishni tasdiqlash uchun FINORA yozing.",
        "Введите FINORA, чтобы подтвердить удаление.",
      ),
    };
  const admin = createAdminClient();
  const { data } = await supabase.auth.getUser();
  if (!admin || !data.user || data.user.id !== user.id) {
    return {
      error: tr(
        locale,
        "Account deletion is unavailable. Try again later.",
        "Hisobni o‘chirish mavjud emas. Keyinroq qayta urining.",
        "Удаление аккаунта недоступно. Попробуйте позже.",
      ),
    };
  }
  if (data.user.identities?.some((identity) => identity.provider === "email")) {
    const currentPassword = currentPasswordSchema.safeParse(form.get("current-password"));
    if (
      !currentPassword.success ||
      !(await verifyCurrentPassword(data.user, currentPassword.data))
    ) {
      return {
        error: tr(
          locale,
          "Couldn’t verify your current password.",
          "Joriy parolni tasdiqlab bo‘lmadi.",
          "Не удалось проверить текущий пароль.",
        ),
      };
    }
  } else {
    const claims = await supabase.auth.getClaims();
    const cutoff = Math.floor(Date.now() / 1000) - 10 * 60;
    const recent = claims.data?.claims.amr?.some(
      (entry) => typeof entry !== "string" && entry.method === "oauth" && entry.timestamp >= cutoff,
    );
    if (!recent)
      return {
        error: tr(
          locale,
          "Sign in again to confirm account deletion.",
          "Hisobni o‘chirishni tasdiqlash uchun qayta kiring.",
          "Войдите снова, чтобы подтвердить удаление аккаунта.",
        ),
      };
  }
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error)
    return {
      error: tr(
        locale,
        "Couldn’t delete your account. Try again later.",
        "Hisobni o‘chirib bo‘lmadi. Keyinroq qayta urining.",
        "Не удалось удалить аккаунт. Попробуйте позже.",
      ),
    };
  await clearSessionCookies();
  redirect("/login?status=deleted");
}
