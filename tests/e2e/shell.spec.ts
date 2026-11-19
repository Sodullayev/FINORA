import { expect, test } from "@playwright/test";
import {
  cleanupTestUser,
  createVerifiedTestUser,
  signInToWorkspace,
  signOutFromWorkspace,
  testUser,
} from "./auth-support";

test("supports mobile navigation, keyboard search, and persistent preferences", async ({
  page,
}) => {
  const user = testUser();
  try {
    await createVerifiedTestUser(user);
    await page.setViewportSize({ width: 320, height: 740 });
    await signInToWorkspace(page, user);
    await page.getByRole("button", { name: "Open navigation" }).click();
    const drawer = page.getByRole("dialog", { name: "Workspace navigation" });
    await expect(drawer).toBeVisible();
    await drawer.getByRole("link", { name: "Transactions" }).click();
    await expect(drawer).toBeHidden();
    await expect(page).toHaveURL(/\/transactions$/);
    await expect(page.getByRole("heading", { name: "Transactions", exact: true })).toBeVisible();
    const transactionWidths = await page.evaluate(() => ({
      document: document.documentElement.scrollWidth,
      viewport: document.documentElement.clientWidth,
    }));
    expect(transactionWidths.document).toBeLessThanOrEqual(transactionWidths.viewport);

    await page.keyboard.press("Control+k");
    const search = page.getByRole("dialog", { name: "Search" });
    await expect(search).toBeVisible();
    await expect(search.getByRole("searchbox")).toBeFocused();
    await search.getByRole("searchbox").fill("budg");
    await search.getByRole("link", { name: "Budgets" }).click();
    await expect(page).toHaveURL(/\/budgets$/);

    const root = page.locator("html");
    await page.getByRole("button", { name: "Switch theme", exact: true }).click();
    await expect(root).toHaveClass(/light/);
    await page.reload();
    await expect(root).toHaveClass(/light/);

    await page.getByRole("button", { name: "Language", exact: true }).click();
    await page.getByRole("menuitem", { name: "Русский" }).click();
    await expect(root).toHaveAttribute("lang", "ru");
    await page.reload();
    await expect(root).toHaveAttribute("lang", "ru");
    const widths = await page.evaluate(() => ({
      document: document.documentElement.scrollWidth,
      viewport: document.documentElement.clientWidth,
    }));
    expect(widths.document).toBeLessThanOrEqual(widths.viewport);
    await page.getByRole("button", { name: "Язык", exact: true }).click();
    await page.getByRole("menuitem", { name: "English" }).click();
    await expect(root).toHaveAttribute("lang", "en");
    await signOutFromWorkspace(page);
  } finally {
    await cleanupTestUser(user.email);
  }
});
