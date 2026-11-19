import { expect, test } from "@playwright/test";
import {
  cleanupTestUser,
  emailLink,
  loopbackUrl,
  pickEnglish,
  signOutFromWorkspace,
  testUser,
} from "./auth-support";

test("verifies email, signs in, recovers credentials and deletes its workspace", async ({
  page,
}) => {
  loopbackUrl("NEXT_PUBLIC_SUPABASE_URL");
  loopbackUrl("FINORA_MAILPIT_URL");
  const user = testUser();
  const recovered = user.password + "X";
  const browserErrors: string[] = [];
  page.on("pageerror", (error) => browserErrors.push(error.message));
  page.on("console", (entry) => {
    if (entry.type() === "error" && entry.text().includes("Content Security Policy"))
      browserErrors.push(entry.text());
  });
  try {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login$/);
    await pickEnglish(page);
    await page.goto("/register");
    await page.getByLabel("Name", { exact: true }).fill(user.name);
    await page.getByLabel("Email", { exact: true }).fill(user.email);
    await page.getByLabel("Password", { exact: true }).fill(user.password);
    await page.getByLabel("Confirm password", { exact: true }).fill(user.password);
    await page.getByRole("button", { name: "Create account", exact: true }).click();
    await expect(page.getByRole("status")).toContainText("Check your email");
    await page.waitForTimeout(1_100);
    await page.getByLabel("Resend to email").fill(user.email);
    await page.getByRole("button", { name: "Resend verification email" }).click();
    await expect(page.getByRole("status").last()).toContainText("new link will be sent");
    const link = await emailLink(user.email, "email");
    await page.goto(link);
    await page.reload();
    await page.getByRole("button", { name: "Verify email" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.goto("/profile");
    await expect(page.getByLabel("Display name")).toHaveValue(user.name);
    await page.getByLabel("Display name").fill("Updated Tester");
    await page.getByRole("button", { name: "Save profile" }).click();
    await expect(page.getByRole("status")).toContainText("Profile saved");
    await signOutFromWorkspace(page);
    await page.getByLabel("Email", { exact: true }).fill(user.email);
    await page.getByLabel("Password", { exact: true }).fill(user.password);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    await signOutFromWorkspace(page);
    await page.goto("/forgot-password");
    await page.getByLabel("Email", { exact: true }).fill(user.email);
    await page.getByRole("button", { name: "Send reset link" }).click();
    await expect(page.getByRole("status")).toContainText("you’ll receive a reset link");
    await page.goto(await emailLink(user.email, "recovery"));
    await page.getByRole("button", { name: "Continue to password reset" }).click();
    await expect(page).toHaveURL(/\/reset-password$/);
    await page.getByLabel("Password", { exact: true }).fill(recovered);
    await page.getByLabel("Confirm password", { exact: true }).fill(recovered);
    await page.getByRole("button", { name: "Reset password", exact: true }).click();
    await expect(page).toHaveURL(/\/login\?status=changed$/);
    await page.getByLabel("Email", { exact: true }).fill(user.email);
    await page.getByLabel("Password", { exact: true }).fill(recovered);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.goto("/security");
    const changed = recovered + "Y";
    const passwordForm = page
      .locator("section")
      .filter({ has: page.getByRole("heading", { name: "Password", exact: true }) });
    await passwordForm.getByLabel("Current password", { exact: true }).fill(user.password);
    await passwordForm.getByLabel("New password", { exact: true }).fill(changed);
    await passwordForm.getByLabel("Confirm new password", { exact: true }).fill(changed);
    await passwordForm.getByRole("button", { name: "Change password", exact: true }).click();
    await expect(passwordForm.getByRole("alert")).toContainText(
      "Couldn’t verify your current password",
    );
    await passwordForm.getByLabel("Current password", { exact: true }).fill(recovered);
    await passwordForm.getByLabel("New password", { exact: true }).fill(changed);
    await passwordForm.getByLabel("Confirm new password", { exact: true }).fill(changed);
    await passwordForm.getByRole("button", { name: "Change password", exact: true }).click();
    await expect(page).toHaveURL(/\/login\?status=changed$/);
    await page.getByLabel("Email", { exact: true }).fill(user.email);
    await page.getByLabel("Password", { exact: true }).fill(changed);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.goto("/security");
    const deletion = page
      .getByRole("region", { name: "Delete account" })
      .or(
        page
          .locator("section")
          .filter({ has: page.getByRole("heading", { name: "Delete account" }) }),
      );
    await deletion.getByLabel("Current password", { exact: true }).fill(changed);
    await deletion.getByLabel("Type FINORA to confirm").fill("FINORA");
    await deletion.getByRole("button", { name: "Permanently delete account" }).click();
    await expect(page).toHaveURL(/\/login\?status=deleted$/);
    await page.goto("/profile");
    await expect(page).toHaveURL(/\/login$/);
    expect(browserErrors).toEqual([]);
  } finally {
    await cleanupTestUser(user.email);
  }
});
