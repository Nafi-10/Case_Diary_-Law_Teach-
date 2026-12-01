// @vitest-environment jsdom
import { fireEvent, screen } from "@testing-library/react";
import { Route } from "react-router-dom";
import { expect, it } from "vitest";
import { caseFixture, renderWorkspace } from "../../test/workspace";
import { Reports } from "./Reports";

it("counts only scheduled hearings in a date range, including either boundary", async () => {
  const { user } = await renderWorkspace(
    <Route path="/reports" element={<Reports />} />,
    {
      path: "/reports",
      workspace: {
        cases: [
          caseFixture({ id: "undated", hearing: "" }),
          caseFixture({ id: "first", hearing: "2026-11-10" }),
          caseFixture({ id: "second", hearing: "2026-11-11" }),
        ],
      },
    },
  );
  const total = screen.getByText("cases in this view").parentElement!;
  expect(total).toHaveTextContent("3");
  fireEvent.change(screen.getByLabelText("Hearing date to"), {
    target: { value: "2026-11-10" },
  });
  expect(total).toHaveTextContent("1");
  fireEvent.change(screen.getByLabelText("Hearing date from"), {
    target: { value: "2026-11-10" },
  });
  expect(total).toHaveTextContent("1");
  await user.click(screen.getByRole("button", { name: "Reset" }));
  expect(total).toHaveTextContent("3");
});
