export const themes = ["dark", "light", "system"] as const;
export type ThemePreference = (typeof themes)[number];
export const themeCookie = "finora-theme";

export function readTheme(value: unknown): ThemePreference | undefined {
  return themes.find((theme) => theme === value);
}
