import { expect, test, type Page, type Locator } from "@playwright/test";
import {
  cleanupTestUser,
  createVerifiedTestUser,
  signInToWorkspace,
  signOutFromWorkspace,
  supabaseTestUser,
  testUser,
} from "./auth-support";
import { dateInUzbekistan } from "./finance-support";

async function editor(page: Page, button: string) {
  await page.getByRole("button", { name: button, exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  return dialog;
}

async function save(form: Locator) {
  await form.getByRole("button", { name: "Save", exact: true }).click();
  await expect(form).toBeHidden();
}

async function choose(form: Locator, label: string, name: string) {
  const select = form.getByLabel(label, { exact: true });
  const value = await select.locator("option").filter({ hasText: name }).getAttribute("value");
  if (!value) throw new Error("Option not found for " + label);
  await select.selectOption(value);
}

test("tracks real ledger balances, category spending, savings and workspace privacy", async ({
  page,
}) => {
  const alice = testUser();
  const bob = testUser();
  const finance = supabaseTestUser();
  const date = dateInUzbekistan();

  try {
    await createVerifiedTestUser(alice);
    await createVerifiedTestUser(bob);
    await signInToWorkspace(page, alice);
    const { error: aliceError } = await finance.auth.signInWithPassword(alice);
    expect(aliceError).toBeNull();

    await page.goto("/accounts");
    await expect(page.getByRole("heading", { name: "Accounts", exact: true })).toBeVisible();
    const account = await editor(page, "New account");
    await account.getByLabel("Name", { exact: true }).fill("Everyday cash");
    await account.getByLabel("Opening balance", { exact: true }).fill("1000000");
    await save(account);
    await expect(page.getByText("Everyday cash", { exact: true }).first()).toBeVisible();

    await page.goto("/transactions");
    const income = await editor(page, "New transaction");
    await choose(income, "Type", "Income");
    await choose(income, "Account", "Everyday cash");
    await income.getByLabel("Description", { exact: true }).fill("Studio invoice");
    await income.getByLabel("Amount", { exact: true }).fill("450000");
    await income.getByLabel("Date", { exact: true }).fill(date);
    await save(income);

    const expense = await editor(page, "New transaction");
    await choose(expense, "Type", "Expense");
    await choose(expense, "Account", "Everyday cash");
    await choose(expense, "Category", "Food");
    await expense.getByLabel("Description", { exact: true }).fill("Groceries and produce");
    await expense.getByLabel("Amount", { exact: true }).fill("350000");
    await expense.getByLabel("Date", { exact: true }).fill(date);
    await save(expense);
    await page.reload();
    await expect(page.getByText("Groceries and produce", { exact: true })).toBeVisible();

    await page.goto("/budgets");
    const budget = await editor(page, "New budget");
    await choose(budget, "Category", "Food");
    await budget.getByLabel("Month", { exact: true }).fill(date.slice(0, 7));
    await budget.getByLabel("Spending limit", { exact: true }).fill("500000");
    await save(budget);
    await expect(page.getByText(/70\s*%/).first()).toBeVisible();

    await page.goto("/goals");
    const goal = await editor(page, "New savings goal");
    await goal.getByLabel("Goal name", { exact: true }).fill("Laptop fund");
    await goal.getByLabel("Target amount", { exact: true }).fill("2000000");
    await save(goal);
    await page.reload();
    await expect(page.getByText("Laptop fund", { exact: true })).toBeVisible();
    const contribution = await editor(page, "Record contribution");
    await contribution.getByLabel("Amount (UZS)", { exact: true }).fill("400000");
    await save(contribution);
    await expect(page.getByRole("progressbar", { name: "Savings progress" })).toHaveAttribute(
      "aria-valuenow",
      "20",
    );
    const withdrawal = await editor(page, "Record withdrawal");
    await withdrawal.getByLabel("Amount (UZS)", { exact: true }).fill("50000");
    await save(withdrawal);
    await expect(page.getByRole("progressbar", { name: "Savings progress" })).toHaveAttribute(
      "aria-valuenow",
      "17.5",
    );

    const accounts = await finance
      .from("account_balances")
      .select("id,name,balance_minor")
      .eq("name", "Everyday cash")
      .single();
    expect(accounts.error).toBeNull();
    expect(String(accounts.data?.balance_minor)).toBe("110000000");
    await page.goto("/accounts");
    const dollarAccount = await editor(page, "New account");
    await dollarAccount.getByLabel("Name", { exact: true }).fill("Dollar reserve");
    await choose(dollarAccount, "Currency", "USD");
    await dollarAccount.getByLabel("Opening balance", { exact: true }).fill("10");
    await save(dollarAccount);

    await page.goto("/transactions");
    const transfer = await editor(page, "New transaction");
    await choose(transfer, "Type", "Transfer");
    await choose(transfer, "Account", "Everyday cash");
    await choose(transfer, "Destination account", "Dollar reserve");
    await transfer.getByLabel("Amount", { exact: true }).fill("130000");
    await transfer.getByLabel("Received amount", { exact: true }).fill("10");
    await transfer.getByLabel("Description", { exact: true }).fill("Currency exchange");
    await transfer.getByLabel("Date", { exact: true }).fill(date);
    await save(transfer);

    async function expectBalances(cash: string, reserve: string) {
      const rows = await finance
        .from("account_balances")
        .select("name,balance_minor")
        .in("name", ["Everyday cash", "Dollar reserve"]);
      expect(rows.error).toBeNull();
      expect(
        Object.fromEntries(rows.data!.map((row) => [row.name, String(row.balance_minor)])),
      ).toEqual({ "Everyday cash": cash, "Dollar reserve": reserve });
    }

    await expectBalances("97000000", "2000");
    const transferRow = page.getByRole("row").filter({ hasText: "Currency exchange" });
    await transferRow.getByRole("button", { name: "Edit transaction", exact: true }).click();
    const edit = page.getByRole("dialog");
    await edit.getByLabel("Amount", { exact: true }).fill("80000");
    await edit.getByLabel("Received amount", { exact: true }).fill("6");
    await save(edit);
    await expectBalances("102000000", "1600");
    await transferRow.getByRole("button", { name: "Delete transaction", exact: true }).click();
    const confirmation = page.getByRole("alertdialog");
    await confirmation.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(confirmation).toBeHidden();
    await expect(transferRow).toBeHidden();
    await expectBalances("110000000", "1000");

    const own = await finance
      .from("transactions")
      .select("id")
      .eq("description", "Studio invoice")
      .single();
    expect(own.error).toBeNull();
    expect(own.data?.id).toBeTruthy();

    const second = supabaseTestUser();
    const login = await second.auth.signInWithPassword(bob);
    expect(login.error).toBeNull();
    const foreign = await second.from("transactions").select("id").eq("id", own.data!.id);
    expect(foreign.error).toBeNull();
    expect(foreign.data).toEqual([]);
    const foreignUpdate = await second
      .from("transactions")
      .update({ description: "Foreign change" })
      .eq("id", own.data!.id)
      .select("id");
    expect(foreignUpdate.error).toBeNull();
    expect(foreignUpdate.data).toEqual([]);
    const ownAgain = await finance
      .from("transactions")
      .select("description")
      .eq("id", own.data!.id)
      .single();
    expect(ownAgain.data?.description).toBe("Studio invoice");
    await signOutFromWorkspace(page);
    await page.goto("/transactions");
    await expect(page).toHaveURL(/\/login$/);
  } finally {
    await Promise.all([cleanupTestUser(alice.email), cleanupTestUser(bob.email)]);
  }
});
