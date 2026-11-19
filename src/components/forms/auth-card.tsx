"use client";

import { ArrowLeft, ArrowRight, Eye, EyeOff, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useActionState, useId, useState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { InlineError } from "@/components/ui/feedback";
import { tr, type Locale } from "@/i18n/locales";

export type AuthState = { error?: string; notice?: string };
type AuthMode = "login" | "register" | "forgot" | "reset";
const unavailableResend = async (): Promise<AuthState> => ({
  error: "Confirmation email resend is unavailable.",
});

type AuthCardProps = {
  mode: AuthMode;
  locale: Locale;
  action: (previous: AuthState, formData: FormData) => Promise<AuthState>;
  resendAction?: (previous: AuthState, formData: FormData) => Promise<AuthState>;
  googleAction?: (formData: FormData) => Promise<void>;
  configured?: boolean;
  initialError?: string;
  initialNotice?: string;
};

function PasswordField({
  label,
  name,
  locale,
  isNew,
}: {
  label: string;
  name: "password" | "confirm";
  locale: Locale;
  isNew: boolean;
}) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const visibilityLabel = visible
    ? tr(locale, "Hide password", "Parolni yashirish", "Скрыть пароль")
    : tr(locale, "Show password", "Parolni ko‘rsatish", "Показать пароль");

  return (
    <div className="grid gap-2">
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <div className="relative">
        <input
          name={name}
          id={id}
          required
          className="field pr-12"
          type={visible ? "text" : "password"}
          autoComplete={isNew ? "new-password" : "current-password"}
          minLength={isNew ? 12 : undefined}
          spellCheck={false}
        />
        <Button
          variant="ghost"
          size="icon"
          className="absolute end-1 top-1/2 -translate-y-1/2"
          aria-label={visibilityLabel}
          title={visibilityLabel}
          aria-pressed={visible}
          onClick={() => setVisible(!visible)}
        >
          {visible ? <EyeOff aria-hidden="true" size={17} /> : <Eye aria-hidden="true" size={17} />}
        </Button>
      </div>
    </div>
  );
}

function GoogleButton({ locale }: { locale: Locale }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" className="w-full" variant="outline" disabled={pending}>
      {pending && <LoaderCircle aria-hidden="true" size={16} className="animate-spin" />}
      {tr(locale, "Continue with Google", "Google orqali davom etish", "Продолжить через Google")}
    </Button>
  );
}

export function AuthCard({
  mode,
  locale,
  action,
  resendAction,
  googleAction,
  configured = true,
  initialError,
  initialNotice,
}: AuthCardProps) {
  const [state, runAction, pending] = useActionState(action, {
    error: initialError,
    notice: initialNotice,
  });
  const [resendState, runResend, resendPending] = useActionState(
    resendAction ?? unavailableResend,
    {},
  );
  const nameId = useId();
  const emailId = useId();
  const titleId = useId();
  const login = mode === "login";
  const register = mode === "register";
  const reset = mode === "reset";
  const fields = {
    heading: {
      login: tr(locale, "Sign in", "Kirish", "Вход"),
      register: tr(locale, "Create your account", "Hisob yarating", "Создайте учётную запись"),
      forgot: tr(locale, "Forgot your password?", "Parolni unutdingizmi?", "Забыли пароль?"),
      reset: tr(locale, "Choose a new password", "Yangi parol tanlang", "Придумайте новый пароль"),
    }[mode],
    description: {
      login: tr(
        locale,
        "Sign in to your FINORA workspace.",
        "FINORA ish makoningizga kiring.",
        "Войдите в своё рабочее пространство FINORA.",
      ),
      register: tr(
        locale,
        "Get your personal workspace for tracking money and reaching your goals.",
        "Mablag‘ingizni kuzatish va maqsadlaringizga erishish uchun shaxsiy ish makonini yarating.",
        "Создайте личное пространство для учёта денег и достижения целей.",
      ),
      forgot: tr(
        locale,
        "Enter the email address you use for FINORA. We’ll send you a reset link.",
        "FINORA uchun ishlatadigan elektron pochta manzilini kiriting. Parolni tiklash havolasini yuboramiz.",
        "Введите адрес электронной почты для FINORA. Мы отправим ссылку для сброса пароля.",
      ),
      reset: tr(
        locale,
        "Set the password you’ll use the next time you sign in.",
        "Keyingi kirishda ishlatadigan parolingizni belgilang.",
        "Установите пароль для следующего входа.",
      ),
    }[mode],
    submit: {
      login: tr(locale, "Sign in", "Kirish", "Войти"),
      register: tr(locale, "Create account", "Hisob yaratish", "Создать учётную запись"),
      forgot: tr(locale, "Send reset link", "Tiklash havolasini yuborish", "Отправить ссылку"),
      reset: tr(locale, "Reset password", "Parolni yangilash", "Сохранить новый пароль"),
    }[mode],
  };

  return (
    <section
      aria-labelledby={titleId}
      className="panel auth-card mx-auto mb-12 mt-10 grid w-[calc(100%-2rem)] max-w-[29rem] gap-6 p-6 sm:mb-18 sm:mt-14 sm:p-8"
    >
      <header className="auth-header grid gap-2">
        <h1 id={titleId} className="text-3xl font-semibold tracking-tight sm:text-4xl">
          {fields.heading}
        </h1>
        <p className="muted text-sm leading-relaxed">{fields.description}</p>
      </header>

      {!configured && (
        <InlineError>
          {tr(
            locale,
            "Sign-in is unavailable until Supabase is configured.",
            "Supabase sozlangach, tizimga kirish mumkin bo‘ladi.",
            "Вход будет доступен после настройки Supabase.",
          )}
        </InlineError>
      )}
      {state.error && <InlineError>{state.error}</InlineError>}
      {state.notice && (
        <p
          role="status"
          className="rounded-xl border border-primary/25 bg-primary/8 px-3 py-2.5 text-sm"
        >
          {state.notice}
        </p>
      )}

      {register && state.notice && resendAction && (
        <form action={runResend} className="grid gap-3" aria-busy={resendPending}>
          <label htmlFor={emailId + "-resend"} className="field-label">
            {tr(locale, "Resend to email", "Qayta yuborish uchun email", "Отправить на email")}
          </label>
          <input
            id={emailId + "-resend"}
            name="email"
            type="email"
            className="field"
            autoComplete="email"
            maxLength={254}
            placeholder="you@example.com"
            required
          />
          <Button type="submit" variant="outline" className="w-full" disabled={resendPending}>
            {tr(
              locale,
              "Resend verification email",
              "Tasdiqlash xatini qayta yuborish",
              "Отправить письмо повторно",
            )}
          </Button>
        </form>
      )}
      {resendState.error && <InlineError>{resendState.error}</InlineError>}
      {resendState.notice && (
        <p role="status" className="muted text-sm">
          {resendState.notice}
        </p>
      )}

      <form action={runAction} aria-busy={pending}>
        <fieldset disabled={pending || !configured} className="grid min-w-0 gap-4">
          {register && (
            <div className="grid gap-2">
              <label className="field-label" htmlFor={nameId}>
                {tr(locale, "Name", "Ism", "Имя")}
              </label>
              <input
                id={nameId}
                name="name"
                className="field"
                autoComplete="name"
                maxLength={100}
                required
              />
            </div>
          )}
          {!reset && (
            <div className="grid gap-2">
              <label className="field-label" htmlFor={emailId}>
                {tr(locale, "Email", "Elektron pochta", "Электронная почта")}
              </label>
              <input
                id={emailId}
                name="email"
                type="email"
                className="field"
                autoComplete={login ? "username" : "email"}
                maxLength={254}
                required
              />
            </div>
          )}
          {mode !== "forgot" && (
            <PasswordField
              name="password"
              label={tr(locale, "Password", "Parol", "Пароль")}
              locale={locale}
              isNew={!login}
            />
          )}
          {(register || reset) && (
            <>
              <PasswordField
                name="confirm"
                label={tr(locale, "Confirm password", "Parolni tasdiqlang", "Подтвердите пароль")}
                locale={locale}
                isNew
              />
              <p className="muted -mt-1 text-sm">
                {tr(
                  locale,
                  "Use at least 12 characters.",
                  "Kamida 12 ta belgidan foydalaning.",
                  "Используйте не менее 12 символов.",
                )}
              </p>
            </>
          )}
          {login && (
            <Link
              href="/forgot-password"
              className="justify-self-end text-sm font-medium text-primary hover:underline"
            >
              {tr(locale, "Forgot password?", "Parolni unutdingizmi?", "Забыли пароль?")}
            </Link>
          )}
          <Button type="submit" size="lg" className="mt-1 w-full">
            {fields.submit}
            {pending ? (
              <LoaderCircle aria-hidden="true" size={16} className="animate-spin" />
            ) : (
              <ArrowRight aria-hidden="true" size={16} />
            )}
          </Button>
        </fieldset>
      </form>

      {configured && googleAction && (login || register) && (
        <div className="grid gap-3">
          <div className="muted flex items-center gap-3 text-xs before:h-px before:grow before:bg-border after:h-px after:grow after:bg-border">
            {tr(locale, "or", "yoki", "или")}
          </div>
          <form action={googleAction}>
            <GoogleButton locale={locale} />
          </form>
        </div>
      )}

      <footer className="auth-footer muted grid gap-3 text-center text-sm leading-relaxed">
        {login || register ? (
          <p>
            {login
              ? tr(locale, "New to FINORA?", "FINORA’da yangimisiz?", "Впервые в FINORA?")
              : tr(
                  locale,
                  "Already have an account?",
                  "Hisobingiz bormi?",
                  "Уже есть учётная запись?",
                )}{" "}
            <Link
              href={login ? "/register" : "/login"}
              className="font-medium text-primary hover:underline"
            >
              {login
                ? tr(locale, "Create account", "Hisob yaratish", "Создать учётную запись")
                : tr(locale, "Sign in", "Kirish", "Войти")}
            </Link>
          </p>
        ) : (
          <Link
            href="/login"
            className="inline-flex items-center justify-center gap-2 font-medium text-primary hover:underline"
          >
            <ArrowLeft aria-hidden="true" size={16} />
            {tr(locale, "Back to sign in", "Kirish sahifasiga qaytish", "Вернуться ко входу")}
          </Link>
        )}
        {register && (
          <p className="text-xs">
            {tr(
              locale,
              "By creating an account, you agree to the",
              "Hisob yaratish orqali siz",
              "Создавая учётную запись, вы принимаете",
            )}{" "}
            <Link href="/terms" className="font-medium text-primary hover:underline">
              {tr(locale, "Terms of service", "Foydalanish shartlariga", "Условия использования")}
            </Link>{" "}
            {tr(
              locale,
              "and acknowledge the",
              "rozilik bildirasiz va",
              "и подтверждаете, что ознакомились с",
            )}{" "}
            <Link href="/privacy" className="font-medium text-primary hover:underline">
              {tr(locale, "Privacy policy", "Maxfiylik siyosati", "Политикой конфиденциальности")}
            </Link>
            {tr(locale, ".", " bilan tanishganingizni tasdiqlaysiz.", ".")}
          </p>
        )}
      </footer>
    </section>
  );
}
