// @vitest-environment jsdom
import { act, fireEvent, screen, within } from "@testing-library/react";
import { Route } from "react-router-dom";
import { beforeEach, expect, it } from "vitest";
import { i18n, i18nReady } from "../../i18n";
import { installDialogSupport } from "../../test/dialog";
import { renderWorkspace } from "../../test/workspace";
import { Team } from "../team/Team";
import { Profile } from "./Profile";

installDialogSupport();

beforeEach(async () => {
  await i18nReady;
  await i18n.loadNamespaces(["profile", "team"]);
  await i18n.changeLanguage("en");
});

it("updates an existing profile validation alert when language changes without losing the draft", async () => {
  const { user } = await renderWorkspace(
    <Route path="/profile" element={<Profile />} />,
    { path: "/profile" },
  );
  const name = await screen.findByLabelText("Full name *");
  await user.clear(name);
  await user.type(name, "Unchanged draft name");
  const file = new File(["sample"], "oversized.png", { type: "image/png" });
  Object.defineProperty(file, "size", { value: 11 * 1024 * 1024 });
  await user.upload(screen.getByLabelText(/Profile image/), file);
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Files must be 10 MB or smaller.",
  );

  await act(async () => {
    await i18n.changeLanguage("bn");
  });

  expect(screen.getByRole("alert")).toHaveTextContent(
    "ফাইলের আকার সর্বোচ্চ ১০ এমবি হতে হবে।",
  );
  expect(screen.getByLabelText("পূর্ণ নাম *")).toHaveValue(
    "Unchanged draft name",
  );
});

it.each([
  {
    email: "owner@example.com",
    message: "This email is already listed in the workspace.",
    translated: "এই ইমেইল ইতিমধ্যে কর্মক্ষেত্রে যুক্ত আছে।",
  },
  {
    email: "new@example.com",
    message: "Your Free demo has 1 seats.",
    translated: "আপনার Free ডেমোতে ১ জনের স্থান আছে।",
  },
])(
  "updates the invitation validation for $email and preserves canonical draft fields",
  async ({ email, message, translated }) => {
    const { user, storage } = await renderWorkspace(
      <Route path="/team" element={<Team />} />,
      {
        path: "/team",
        workspace: {
          plan: "Free",
          members: [
            {
              id: "owner",
              name: "Original Owner",
              email: "owner@example.com",
              role: "Owner",
              status: "Active",
              scope: "Workspace",
            },
          ],
        },
      },
    );
    await user.click(
      await screen.findByRole("button", { name: "Prepare invitation" }),
    );
    const dialog = screen.getByRole("dialog", {
      name: "Prepare an invitation",
    });
    await user.type(within(dialog).getByLabelText("Name *"), "Draft Member");
    await user.type(within(dialog).getByLabelText("Email *"), email);
    await user.selectOptions(within(dialog).getByLabelText("Role"), "Viewer");
    await user.selectOptions(
      within(dialog).getByLabelText("Access scope *"),
      "Workspace",
    );
    fireEvent.submit(
      within(dialog)
        .getByRole("button", { name: "Save invitation draft" })
        .closest("form")!,
    );
    expect(within(dialog).getByRole("alert")).toHaveTextContent(message);

    await act(async () => {
      await i18n.changeLanguage("bn");
    });

    expect(within(dialog).getByRole("alert")).toHaveTextContent(translated);
    expect(within(dialog).getByLabelText("নাম *")).toHaveValue("Draft Member");
    expect(within(dialog).getByLabelText("ইমেইল *")).toHaveValue(email);
    expect(within(dialog).getByLabelText("ভূমিকা")).toHaveValue("Viewer");
    expect(within(dialog).getByLabelText("প্রবেশাধিকারের পরিসর *")).toHaveValue(
      "Workspace",
    );
    expect((await storage.load())!.workspaces.advocate.members).toHaveLength(1);
  },
);
