"use client";

import { DropdownMenu } from "radix-ui";
import { Check, Globe2, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useTransition } from "react";
import { toast } from "sonner";
import { changeTheme } from "@/features/settings/actions";
import { changeLanguage } from "@/i18n/actions";
import { languageNames, locales, tr, type Locale } from "@/i18n/locales";
import { Button } from "@/components/ui/button";

export function ThemeToggle({ locale }: { locale: Locale }) {
  const { resolvedTheme, setTheme } = useTheme();
  const [pending, startTransition] = useTransition();
  const label = tr(locale, "Switch theme", "Mavzuni almashtirish", "Переключить тему");
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={label}
      title={label}
      disabled={pending}
      onClick={() => {
        const next = resolvedTheme === "dark" ? "light" : "dark";
        startTransition(async () => {
          try {
            await changeTheme(next);
            setTheme(next);
          } catch {
            toast.error(
              tr(
                locale,
                "Couldn’t save the theme.",
                "Mavzuni saqlab bo‘lmadi.",
                "Не удалось сохранить тему.",
              ),
            );
          }
        });
      }}
    >
      <Sun className="icon-for-dark" aria-hidden="true" size={19} />
      <Moon className="icon-for-light" aria-hidden="true" size={19} />
    </Button>
  );
}

export function LanguageMenu({
  locale,
  persist = changeLanguage,
}: {
  locale: Locale;
  persist?: (language: string) => Promise<void>;
}) {
  const [pending, startTransition] = useTransition();
  const label = tr(locale, "Language", "Til", "Язык");
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button variant="ghost" size="icon" aria-label={label} title={label} disabled={pending}>
          <Globe2 aria-hidden="true" size={19} />
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className="menu-panel" align="end" sideOffset={7}>
          {locales.map((language) => (
            <DropdownMenu.Item
              className="menu-item"
              key={language}
              lang={language}
              onSelect={() => {
                if (language === locale) return;
                startTransition(async () => {
                  try {
                    await persist(language);
                  } catch {
                    toast.error(
                      tr(
                        locale,
                        "Couldn’t change the language.",
                        "Tilni almashtirib bo‘lmadi.",
                        "Не удалось изменить язык.",
                      ),
                    );
                  }
                });
              }}
            >
              {languageNames[language]}
              {language === locale && (
                <Check aria-hidden="true" size={15} className="ml-auto text-primary" />
              )}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
