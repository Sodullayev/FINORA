import { randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

export function loopbackUrl(variable: string) {
  const value = process.env[variable];
  if (!value) throw new Error("Set " + variable + " to run the local Supabase browser tests.");
  const url = new URL(value);
  if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
    throw new Error(variable + " must point to a loopback test service.");
  }
  return url.origin;
}

export function testUser() {
  const id = randomUUID();
  return { email: `finora-e2e-${id}@example.com`, password: "F1nora!" + id, name: "Finora Tester" };
}

export function supabaseTestAdmin() {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error("Set SUPABASE_SECRET_KEY for isolated local test data.");
  return createClient(loopbackUrl("NEXT_PUBLIC_SUPABASE_URL"), secret, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function cleanupTestUser(email: string) {
  if (!/^finora-e2e-[\da-f-]{36}@example\.com$/.test(email)) {
    throw new Error("Cleanup is restricted to generated test identities.");
  }
  const admin = supabaseTestAdmin();
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ perPage: 100, page });
    if (error) throw new Error("Couldn’t list local test identities.");
    const user = data.users.find((row) => row.email === email);
    if (user) {
      const result = await admin.auth.admin.deleteUser(user.id);
      if (result.error) throw new Error("Couldn’t delete the local test identity.");
      return;
    }
    if (data.users.length < 100) return;
  }
}

export async function signOutFromWorkspace(page: Page) {
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
}

export async function pickEnglish(page: Page) {
  await page.getByRole("button", { name: "Til", exact: true }).click();
  await page.getByRole("menuitem", { name: "English" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
}

export async function emailLink(email: string, type: "email" | "recovery") {
  const mailpit = loopbackUrl("FINORA_MAILPIT_URL");
  const query = new URLSearchParams({ query: "to:" + email });
  let link: string | undefined;
  await expect
    .poll(
      async () => {
        const result = await fetch(mailpit + "/view/latest.html?" + query);
        if (!result.ok) return false;
        const body = (await result.text()).replaceAll("&amp;", "&");
        link = body.match(/href="([^"]*\/auth\/confirm\?[^"]+)"/)?.[1];
        return Boolean(link && new URL(link).searchParams.get("type") === type);
      },
      { timeout: 20_000 },
    )
    .toBe(true);
  if (!link || new URL(link).origin !== "http://localhost:3000") {
    throw new Error("Unexpected origin in local verification link.");
  }
  return link;
}

export function supabaseTestUser() {
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!key) throw new Error("Set the local Supabase publishable key.");
  return createClient(loopbackUrl("NEXT_PUBLIC_SUPABASE_URL"), key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function createVerifiedTestUser(user: ReturnType<typeof testUser>) {
  const { data, error } = await supabaseTestAdmin().auth.admin.createUser({
    email: user.email,
    password: user.password,
    email_confirm: true,
    user_metadata: { display_name: user.name, locale: "en" },
  });
  if (error || !data.user) throw new Error("Couldn’t create the local verified test user.");
  return data.user.id;
}

export async function signInToWorkspace(page: Page, user: ReturnType<typeof testUser>) {
  await page
    .context()
    .addCookies([{ name: "finora-locale", value: "en", url: "http://localhost:3000" }]);
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(user.email);
  await page.getByLabel("Password", { exact: true }).fill(user.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}
