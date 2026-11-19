import { cookies } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { asLocale, localeCookie, timezone } from "./locales";
import { messages } from "./messages";

export default getRequestConfig(async () => {
  const locale = asLocale((await cookies()).get(localeCookie)?.value);
  return { locale, messages: messages[locale], timeZone: timezone };
});
