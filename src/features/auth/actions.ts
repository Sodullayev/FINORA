"use server";

import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { tr, asLocale } from "@/i18n/locales";
import { createClient } from "@/lib/supabase/server";
import { getSiteOrigin, supabaseEnvironment } from "@/lib/supabase/config";
import type { AuthState } from "@/components/forms/auth-card";
import {
  canResetPassword,
  clearRecovery,
  clearSessionCookies,
  markRecovery,
  persistProfileLocale,
} from "./session";
import {
  emailSchema,
  passwordPairSchema,
  registrationSchema,
  signInSchema,
  tokenHashSchema,
} from "./validation";

export async function signIn(_previous: AuthState, form: FormData): Promise<AuthState> {
  const locale = asLocale(await getLocale());
  const values = signInSchema.safeParse(Object.fromEntries(form));
  if (!values.success || !supabaseEnvironment()) {
    return {
      error: tr(
        locale,
        "Enter a valid email address and password.",
        "Elektron pochta va parolni to‘g‘ri kiriting.",
        "Введите действительный email и пароль.",
      ),
    };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(values.data);
  if (error) {
    if (error.status === 429)
      return {
        error: tr(
          locale,
          "Too many attempts. Try again shortly.",
          "Urinishlar soni oshdi. Birozdan keyin qayta urining.",
          "Слишком много попыток. Попробуйте чуть позже.",
        ),
      };
    if (error.code === "email_not_confirmed")
      return {
        error: tr(
          locale,
          "Verify your email before signing in.",
          "Kirishdan oldin elektron pochtangizni tasdiqlang.",
          "Подтвердите email перед входом.",
        ),
      };
    return {
      error: tr(
        locale,
        "Couldn’t sign in with those details.",
        "Bu ma’lumotlar bilan kirib bo‘lmadi.",
        "Не удалось войти с этими данными.",
      ),
    };
  }
  await clearRecovery();
  await persistProfileLocale(supabase, data.user.id);
  redirect("/dashboard");
}

export async function register(_previous: AuthState, form: FormData): Promise<AuthState> {
  const locale = asLocale(await getLocale());
  const values = registrationSchema.safeParse(Object.fromEntries(form));
  if (!values.success || !supabaseEnvironment()) {
    return {
      error: tr(
        locale,
        "Check your name, email, and matching passwords.",
        "Ism, elektron pochta va bir xil parollarni tekshiring.",
        "Проверьте имя, email и совпадение паролей.",
      ),
    };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: values.data.email,
    password: values.data.password,
    options: {
      emailRedirectTo: getSiteOrigin() + "/auth/callback",
      data: { display_name: values.data.name, locale },
    },
  });
  if (error && error.code !== "user_already_exists") {
    return {
      error: tr(
        locale,
        "Couldn’t register right now. Try again shortly.",
        "Hozir ro‘yxatdan o‘tib bo‘lmadi. Birozdan keyin qayta urining.",
        "Не удалось зарегистрироваться. Попробуйте чуть позже.",
      ),
    };
  }
  if (data.session) redirect("/dashboard");
  return {
    notice: tr(
      locale,
      "Check your email for a verification link.",
      "Tasdiqlash havolasi uchun pochtangizni tekshiring.",
      "Проверьте почту. Мы отправили ссылку для подтверждения.",
    ),
  };
}

export async function resendSignupConfirmation(
  _previous: AuthState,
  form: FormData,
): Promise<AuthState> {
  const locale = asLocale(await getLocale());
  const email = emailSchema.safeParse(form.get("email"));
  if (!email.success || !supabaseEnvironment()) {
    return {
      error: tr(
        locale,
        "Enter a valid email address.",
        "Elektron pochta manzilini to‘g‘ri kiriting.",
        "Введите действительный адрес email.",
      ),
    };
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: email.data,
    options: { emailRedirectTo: getSiteOrigin() + "/auth/callback" },
  });
  if (error && error.status !== 429) {
    console.error("FINORA signup confirmation resend failed", error.code);
  }
  return {
    notice: tr(
      locale,
      "If this address has an unverified FINORA account, a new link will be sent. Check Spam too.",
      "Bu manzilga tasdiqlanmagan FINORA hisobi bog‘langan bo‘lsa, yangi havola yuboriladi. Spam papkasini ham tekshiring.",
      "Если для этого адреса есть неподтверждённая учётная запись FINORA, мы отправим новую ссылку. Проверьте папку «Спам».",
    ),
  };
}

export async function requestPasswordReset(
  _previous: AuthState,
  form: FormData,
): Promise<AuthState> {
  const locale = asLocale(await getLocale());
  const email = emailSchema.safeParse(form.get("email"));
  if (!email.success || !supabaseEnvironment()) {
    return {
      error: tr(
        locale,
        "Enter a valid email address.",
        "Elektron pochta manzilini to‘g‘ri kiriting.",
        "Введите действительный адрес email.",
      ),
    };
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email.data, {
    redirectTo: getSiteOrigin() + "/auth/callback",
  });
  if (error && error.status !== 429) {
    return {
      error: tr(
        locale,
        "Couldn’t request a link right now. Try again later.",
        "Hozir havolani so‘rab bo‘lmadi. Keyinroq qayta urining.",
        "Не удалось запросить ссылку. Попробуйте позже.",
      ),
    };
  }
  return {
    notice: tr(
      locale,
      "If there’s an account for that email, you’ll receive a reset link.",
      "Bu pochta manziliga hisob bog‘langan bo‘lsa, tiklash havolasi keladi.",
      "Если с этим email связан аккаунт, мы отправим ссылку для сброса.",
    ),
  };
}

export async function confirmEmailLink(form: FormData) {
  const token = tokenHashSchema.safeParse(form.get("token"));
  const type = form.get("type");
  if (!token.success || (type !== "email" && type !== "recovery") || !supabaseEnvironment())
    redirect("/login?status=invalid-link");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ token_hash: token.data, type });
  if (error || !data.user || !data.session) redirect("/login?status=invalid-link");
  await persistProfileLocale(supabase, data.user.id);
  if (type === "recovery") {
    if (!(await markRecovery(supabase, data.user.id, data.session.access_token))) {
      await supabase.auth.signOut({ scope: "local" });
      await clearSessionCookies();
      redirect("/login?status=invalid-link");
    }
    redirect("/reset-password");
  }
  await clearRecovery();
  redirect("/dashboard");
}

export async function resetPassword(_previous: AuthState, form: FormData): Promise<AuthState> {
  const locale = asLocale(await getLocale());
  const values = passwordPairSchema.safeParse(Object.fromEntries(form));
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user || !(await canResetPassword(supabase, data.user.id))) redirect("/forgot-password");
  if (!values.success)
    return {
      error: tr(
        locale,
        "Enter matching passwords of at least 12 characters.",
        "Kamida 12 belgidan iborat bir xil parollarni kiriting.",
        "Введите одинаковые пароли длиной от 12 символов.",
      ),
    };
  const { error } = await supabase.auth.updateUser({ password: values.data.password });
  if (error)
    return {
      error: tr(
        locale,
        "Couldn’t change the password. Try a different password.",
        "Parolni o‘zgartirib bo‘lmadi. Boshqa parolni sinab ko‘ring.",
        "Не удалось сменить пароль. Попробуйте другой пароль.",
      ),
    };
  await supabase.auth.signOut({ scope: "global" });
  await clearSessionCookies();
  redirect("/login?status=changed");
}

export async function googleSignIn() {
  if (process.env.ENABLE_GOOGLE_OAUTH !== "true" || !supabaseEnvironment()) redirect("/login");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: getSiteOrigin() + "/auth/callback" },
  });
  if (error || !data.url) redirect("/login?status=oauth-failed");
  redirect(data.url);
}

export async function signOut() {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error && error.code !== "session_not_found") {
    const locale = asLocale(await getLocale());
    throw new Error(
      tr(
        locale,
        "Couldn’t revoke the session. Try again.",
        "Seansni tugatib bo‘lmadi. Qayta urining.",
        "Не удалось завершить сеанс. Попробуйте ещё раз.",
      ),
    );
  }
  await clearSessionCookies();
  redirect("/login");
}
