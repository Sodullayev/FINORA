import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { Button } from "@/components/ui/button";
import { Editor } from "@/features/finance/editor";
import { accountSchema } from "@/features/finance/validation";

afterEach(cleanup);

it("shows a localized field error and submits the corrected finance form", async () => {
  const user = userEvent.setup();
  const save = vi.fn(async () => ({ ok: true }) as const);

  render(
    <Editor
      locale="en"
      title="New account"
      description="Configure your test account."
      trigger={<Button>New account</Button>}
      fields={[
        { name: "openingBalance", label: "Opening balance", type: "decimal", required: true },
      ]}
      schema={accountSchema}
      defaultValues={{ name: "Savings", kind: "cash", currency: "UZS", openingBalance: "0" }}
      save={save}
    />,
  );

  await user.click(screen.getByRole("button", { name: "New account" }));
  const dialog = within(screen.getByRole("dialog", { name: "New account" }));
  const amount = dialog.getByRole("textbox", { name: "Opening balance" });
  await user.clear(amount);
  await user.type(amount, "12.345");
  await user.click(dialog.getByRole("button", { name: "Save" }));
  expect(await dialog.findByRole("alert")).toHaveTextContent("up to two decimal places");
  expect(amount).toHaveAttribute("aria-invalid", "true");
  expect(save).not.toHaveBeenCalled();

  await user.clear(amount);
  await user.type(amount, "12.34");
  await user.click(dialog.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(save).toHaveBeenCalledWith({
    name: "Savings",
    kind: "cash",
    currency: "UZS",
    openingBalance: "12.34",
  });
});
