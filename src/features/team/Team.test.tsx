// @vitest-environment jsdom
import { screen, within } from "@testing-library/react";
import { Route } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import { createDemo } from "../../data/demo";
import { i18n, i18nReady } from "../../i18n";
import { renderWorkspace } from "../../test/workspace";
import { installDialogSupport } from "../../test/dialog";
import { Team } from "./Team";

installDialogSupport();
beforeEach(async () => {
  await i18nReady;
  await i18n.changeLanguage("en");
});

describe("chamber subscription seats", () => {
  it("counts the owner and pending invites, allowing the fifth Pro member but not the sixth", async () => {
    const members = createDemo("advocate").members;
    const { user, storage } = await renderWorkspace(
      <Route path="/team" element={<Team />} />,
      {
        path: "/team",
        workspace: {
          plan: "Pro",
          members: [
            ...members,
            {
              id: "junior-4",
              name: "Junior Four",
              email: "four@example.com",
              role: "Advocate",
              status: "Active",
              scope: "Workspace",
            },
          ],
        },
      },
    );
    const invite = async (name: string, email: string) => {
      await user.click(
        screen.getByRole("button", { name: "Prepare invitation" }),
      );
      const dialog = within(screen.getByRole("dialog"));
      await user.type(dialog.getByLabelText("Name *"), name);
      await user.type(dialog.getByLabelText("Email *"), email);
      await user.selectOptions(dialog.getByLabelText("Role"), "Assistant");
      await user.selectOptions(
        dialog.getByLabelText("Access scope *"),
        "Workspace",
      );
      await user.click(
        dialog.getByRole("button", { name: "Save invitation draft" }),
      );
    };
    await invite("Junior Five", "five@example.com");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByText("Junior Five")).toBeInTheDocument();
    await invite("Junior Six", "six@example.com");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Your Pro demo has 5 seats",
    );
    const saved = await storage.load();
    expect(saved?.workspaces.advocate.members).toHaveLength(5);
    expect(
      saved?.workspaces.advocate.members.some(
        (member) => member.email === "six@example.com",
      ),
    ).toBe(false);
  });
});
