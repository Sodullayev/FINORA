import { expect, test } from "@playwright/test";
import {
  cleanupTestUser,
  createVerifiedTestUser,
  signInToWorkspace,
  testUser,
} from "./auth-support";
import { reportingFixture } from "./finance-support";

test("calculates dashboard totals from the ledger and applies analytics filters", async ({
  page,
}) => {
  const user = testUser();
  try {
    await createVerifiedTestUser(user);
    const fixture = await reportingFixture(user);
    await signInToWorkspace(page, user);
    const metric = (name: string) => page.getByRole("region", { name, exact: true });
    await expect(metric("Total balance")).toContainText("1,100,000");
    await expect(metric("Total income")).toContainText("450,000");
    await expect(metric("Total expenses")).toContainText("350,000");
    await expect(metric("Net cash flow")).toContainText("100,000");
    await expect(metric("Savings rate")).toContainText("22.2%");
    await expect(metric("Monthly budget usage")).toContainText("70%");
    await expect(page.getByRole("heading", { name: "Income vs Expenses" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Balance history" })).toBeVisible();
    await expect(page.getByText("Food market", { exact: true })).toBeVisible();

    await page.getByLabel("Period", { exact: true }).selectOption("last-month");
    await page.getByRole("button", { name: "Apply filters" }).click();
    await expect(page).toHaveURL(/range=last-month/);
    await expect(metric("Total income")).toContainText(/UZS\s*0\b/);

    await page.getByLabel("Period", { exact: true }).selectOption("custom");
    await page.getByLabel("From", { exact: true }).fill(fixture.date);
    await page.getByLabel("To", { exact: true }).fill(fixture.date);
    await page.getByRole("button", { name: "Apply filters" }).click();
    await expect(page).toHaveURL(/range=custom/);
    await expect(metric("Total income")).toContainText("450,000");

    await page.goto("/analytics");
    await expect(page.getByRole("heading", { name: "Analytics", exact: true })).toBeVisible();
    await page.getByLabel("Account", { exact: true }).selectOption(fixture.accountId);
    await page.getByLabel("Category", { exact: true }).selectOption(fixture.categoryId);
    await page.getByRole("button", { name: "Apply filters" }).click();
    await expect(page).toHaveURL(new RegExp("account=" + fixture.accountId));
    await expect(page).toHaveURL(new RegExp("category=" + fixture.categoryId));
    await expect(page.getByText(/350,000/).first()).toBeVisible();

    const update = await fixture.supabase
      .from("transactions")
      .update({ amount_minor: 50_000_000 })
      .eq("id", fixture.incomeId);
    expect(update.error).toBeNull();
    await page.goto("/dashboard");
    await expect(metric("Total income")).toContainText("500,000");
    await expect(metric("Total balance")).toContainText("1,150,000");
  } finally {
    await cleanupTestUser(user.email);
  }
});
