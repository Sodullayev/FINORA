import { readFile } from "node:fs/promises";
import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  cleanupTestUser,
  createVerifiedTestUser,
  signInToWorkspace,
  testUser,
} from "./auth-support";
import { reportingFixture } from "./finance-support";

async function clickDownload(page: Page, trigger: Locator) {
  const event = page.waitForEvent("download");
  await trigger.click();
  const download = await event;
  const path = await download.path();
  if (!path) throw new Error("Download is unavailable.");
  return { data: await readFile(path), filename: download.suggestedFilename() };
}

test("preserves historical rates, runs recurrence once, and exports private reports", async ({
  page,
  request,
}) => {
  const user = testUser();
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) throw new Error("Configure CRON_SECRET in the local test environment.");
  try {
    await createVerifiedTestUser(user);
    const fixture = await reportingFixture(user);
    await signInToWorkspace(page, user);
    const earlier = new Date(Date.parse(fixture.date + "T00:00:00Z") - 12 * 86_400_000)
      .toISOString()
      .slice(0, 10);

    await page.goto("/settings");
    const fx = page.locator("#exchange-rates");
    await fx.getByLabel("Rate", { exact: true }).fill("10000");
    await fx.getByLabel("Effective date").fill(earlier);
    await fx.getByRole("button", { name: "Save exchange rate" }).click();
    await expect(fx.getByRole("status")).toContainText("Exchange rate saved");
    await expect(page.getByText("Stale", { exact: true })).toBeVisible();

    const foreign = await fixture.supabase
      .from("accounts")
      .insert({
        name: "US cash",
        kind: "cash",
        currency: "USD",
      })
      .select("id")
      .single();
    expect(foreign.error).toBeNull();
    const oldIncome = await fixture.supabase
      .from("transactions")
      .insert({
        account_id: foreign.data!.id,
        kind: "income",
        currency: "USD",
        amount_minor: 10_000,
        description: "Dollar invoice",
        occurred_on: fixture.date,
      })
      .select("id,fx_snapshot")
      .single();
    expect(oldIncome.error).toBeNull();
    expect(Number(oldIncome.data?.fx_snapshot.UZS.rate)).toBe(10_000);

    await fx.getByLabel("Rate", { exact: true }).fill("12000");
    await fx.getByLabel("Effective date").fill(fixture.date);
    await fx.getByRole("button", { name: "Save exchange rate" }).click();
    await expect(page.getByText("12,000", { exact: true })).toBeVisible();
    const edit = await fixture.supabase
      .from("transactions")
      .update({ description: "Dollar invoice adjusted" })
      .eq("id", oldIncome.data!.id)
      .select("fx_snapshot")
      .single();
    expect(edit.error).toBeNull();
    expect(Number(edit.data?.fx_snapshot.UZS.rate)).toBe(10_000);

    await page.goto("/dashboard");
    await expect(page.getByRole("region", { name: "Total income", exact: true })).toContainText(
      "1,450,000",
    );
    await expect(page.getByText(/older than seven days at the valuation date/)).toBeVisible();

    await page.goto("/recurring");
    await page.getByRole("button", { name: "New recurring rule" }).click();
    const rule = page.getByRole("dialog");
    await rule.getByLabel("Description", { exact: true }).fill("Studio internet");
    await rule.getByLabel("Account", { exact: true }).selectOption(fixture.accountId);
    await rule.getByLabel("Amount", { exact: true }).fill("25000");
    await rule.getByLabel("Start date", { exact: true }).fill(fixture.date);
    await rule.getByRole("button", { name: "Save", exact: true }).click();
    await expect(rule).toBeHidden();

    expect((await request.get("/api/cron/finance")).status()).toBe(401);
    const headers = { authorization: "Bearer " + cronSecret };
    const scheduled = await request.get("/api/cron/finance", { headers });
    expect(scheduled.ok()).toBe(true);
    const retry = await request.get("/api/cron/finance", { headers });
    expect(retry.ok()).toBe(true);
    const recurringTransactions = await fixture.supabase
      .from("transactions")
      .select("id")
      .eq("description", "Studio internet");
    expect(recurringTransactions.error).toBeNull();
    expect(recurringTransactions.data).toHaveLength(1);

    await page.goto("/notifications?view=unread");
    await expect(
      page.getByRole("link", { name: "Budget threshold reached", exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Mark as read", exact: true }).first().click();
    await expect(page.getByRole("button", { name: "Mark all as read", exact: true })).toBeEnabled();
    await page.getByRole("button", { name: "Mark all as read", exact: true }).click();
    await expect(page.getByRole("heading", { name: "No unread notifications" })).toBeVisible();
    await page.getByRole("link", { name: "All", exact: true }).click();
    await page.getByRole("button", { name: "Delete notification" }).first().click();
    const removal = page.getByRole("alertdialog");
    await removal.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(removal).toBeHidden();

    await page.goto("/reports");
    const csv = await clickDownload(
      page,
      page.getByRole("button", { name: "Download CSV", exact: true }),
    );
    expect(csv.filename).toMatch(/\.csv$/);
    expect(csv.data.toString("utf8")).toContain("Dollar invoice adjusted");
    expect(csv.data.toString("utf8")).toContain(fixture.month);
    expect(csv.data.toString("utf8")).toContain("UZS");
    const pdf = await clickDownload(
      page,
      page.getByRole("button", { name: "Download PDF", exact: true }),
    );
    expect(pdf.filename).toMatch(/\.pdf$/);
    expect(pdf.data.subarray(0, 5).toString()).toBe("%PDF-");
    expect(pdf.data.length).toBeGreaterThan(1000);
    expect((await request.get("/api/reports?format=csv")).status()).toBe(401);
  } finally {
    await cleanupTestUser(user.email);
  }
});

test("imports a CSV once and exports its filtered transaction results", async ({ page }) => {
  const user = testUser();
  try {
    await createVerifiedTestUser(user);
    const fixture = await reportingFixture(user);
    await signInToWorkspace(page, user);
    await page.goto("/transactions");
    const contents = [
      "date,type,account,amount,description,currency,category",
      [fixture.date, "expense", "Main wallet", "1500.50", "CSV coffee", "UZS", "Food"].join(","),
    ].join("\r\n");
    await page.getByRole("button", { name: "Import CSV", exact: true }).click();
    let dialog = page.getByRole("dialog");
    const file = { name: "bank.csv", mimeType: "text/csv", buffer: Buffer.from(contents) };
    await dialog.getByLabel("CSV file", { exact: true }).setInputFiles(file);
    await dialog.getByRole("button", { name: "Import transactions", exact: true }).click();
    await expect(dialog.getByRole("status")).toContainText(
      "Imported 1. Skipped 0 matching entries.",
    );
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();

    await page.getByRole("button", { name: "Import CSV", exact: true }).click();
    dialog = page.getByRole("dialog");
    await dialog.getByLabel("CSV file", { exact: true }).setInputFiles(file);
    await dialog.getByRole("button", { name: "Import transactions", exact: true }).click();
    await expect(dialog.getByRole("status")).toContainText(
      "Imported 0. Skipped 1 matching entries.",
    );
    await page.keyboard.press("Escape");

    await page.goto("/transactions?q=CSV%20coffee");
    await expect(page.getByRole("row").filter({ hasText: "CSV coffee" })).toHaveCount(1);
    const exp = await clickDownload(
      page,
      page.getByRole("link", { name: "Export CSV", exact: true }),
    );
    const text = exp.data.toString("utf8");
    expect(text).toContain("CSV coffee");
    expect(text).toContain("1500.50");
    expect(text).not.toContain("Client invoice");
  } finally {
    await cleanupTestUser(user.email);
  }
});
