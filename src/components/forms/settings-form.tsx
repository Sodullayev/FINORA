"use client";

import { useActionState, type ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InlineError } from "@/components/ui/feedback";
import type { AuthState } from "./auth-card";

export function SettingsForm({
  action,
  label,
  children,
  destructive = false,
}: {
  action: (state: AuthState, form: FormData) => Promise<AuthState>;
  label: string;
  children: ReactNode;
  destructive?: boolean;
}) {
  const [state, submit, pending] = useActionState(action, {});
  return (
    <form action={submit} aria-busy={pending}>
      <fieldset disabled={pending} className="grid min-w-0 gap-4">
        {children}
        {state.error && <InlineError>{state.error}</InlineError>}
        {state.notice && (
          <p role="status" className="text-sm text-income">
            {state.notice}
          </p>
        )}
        <Button
          variant={destructive ? "destructive" : "default"}
          className="justify-self-start"
          type="submit"
        >
          {pending && <LoaderCircle aria-hidden="true" size={16} className="animate-spin" />}
          {label}
        </Button>
      </fieldset>
    </form>
  );
}
