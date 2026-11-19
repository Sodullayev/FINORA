"use client";

import { ThemeProvider, useTheme } from "next-themes";
import { Toaster } from "sonner";
import { useEffect, type ReactNode } from "react";
import type { ThemePreference } from "@/features/settings/theme";

function ThemeBridge({ preference }: { preference?: ThemePreference }) {
  const { setTheme } = useTheme();

  useEffect(() => {
    if (preference) setTheme(preference);
  }, [preference, setTheme]);

  return null;
}

export function Providers({
  children,
  nonce,
  persistedTheme,
}: {
  children: ReactNode;
  nonce?: string;
  persistedTheme?: ThemePreference;
}) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme={persistedTheme ?? "dark"}
      storageKey="finora-theme"
      enableSystem
      nonce={nonce}
    >
      <ThemeBridge preference={persistedTheme} />
      {children}
      <Toaster
        position="bottom-right"
        richColors
        closeButton
        toastOptions={{ className: "finora-toast" }}
      />
    </ThemeProvider>
  );
}
