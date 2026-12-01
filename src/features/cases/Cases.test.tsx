// @vitest-environment jsdom
import { screen, within } from "@testing-library/react";
import { Route } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { caseFixture, renderWorkspace } from "../../test/workspace";
import { Cases } from "./Cases";

const cases = [
  caseFixture({
    id: "active-dhaka",
    number: "TS 101/2026",
    party: "River Trading",
    hearing: "2026-11-01",
  }),
  caseFixture({
    id: "pending-dhaka",
    number: "TS 102/2026",
    party: "River Trading",
    status: "Pending",
    hearing: "2026-11-02",
  }),
  caseFixture({
    id: "active-sylhet",
    number: "TS 103/2026",
    party: "River Trading",
    court: "District Court, Sylhet",
    hearing: "2026-11-03",
  }),
  ...Array.from({ length: 7 }, (_, i) =>
    caseFixture({
      id: `other-${i}`,
      number: `TS ${104 + i}/2026`,
      party: `Other Client ${i}`,
      status: "Closed",
      hearing: `2026-11-${String(i + 4).padStart(2, "0")}`,
    }),
  ),
];

const visibleNumbers = () =>
  within(screen.getByRole("table"))
    .getAllByRole("link", { name: /^TS / })
    .map((link) => link.textContent);

describe("Cases", () => {
  it("combines URL search, status, court and hearing date filters", async () => {
    const { user } = await renderWorkspace(
      <Route path="/cases" element={<Cases />} />,
      {
        path: "/cases?q=river",
        workspace: { cases },
      },
    );
    expect(screen.getByRole("textbox", { name: "Search cases" })).toHaveValue(
      "river",
    );
    expect(visibleNumbers()).toEqual([
      "TS 101/2026",
      "TS 102/2026",
      "TS 103/2026",
    ]);

    await user.click(screen.getByRole("tab", { name: "Active" }));
    expect(visibleNumbers()).toEqual(["TS 101/2026", "TS 103/2026"]);
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Filter by court" }),
      "District Court, Dhaka",
    );
    expect(visibleNumbers()).toEqual(["TS 101/2026"]);
    await user.type(
      screen.getByLabelText("Filter by hearing date"),
      "2026-11-02",
    );
    expect(
      screen.getByRole("heading", { name: "No cases match your search" }),
    ).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getByRole("textbox", { name: "Search cases" })).toHaveValue(
      "",
    );
    expect(
      screen.getByRole("combobox", { name: "Filter by court" }),
    ).toHaveValue("All");
    expect(screen.getByLabelText("Filter by hearing date")).toHaveValue("");
    expect(screen.getByRole("tab", { name: "All cases" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByText("Showing 1–8 of 10 cases")).toBeVisible();
  });

  it("paginates results and returns to page one when search changes or filters reset", async () => {
    const { user } = await renderWorkspace(
      <Route path="/cases" element={<Cases />} />,
      { workspace: { cases } },
    );
    expect(visibleNumbers()).toHaveLength(8);
    expect(
      screen.getByRole("button", { name: "Previous page" }),
    ).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Next page" }));
    expect(visibleNumbers()).toEqual(["TS 109/2026", "TS 110/2026"]);
    expect(screen.getByRole("button", { name: "Next page" })).toBeDisabled();

    // Keep multiple pages of matches so clamping cannot hide a stale page.
    await user.type(
      screen.getByRole("textbox", { name: "Search cases" }),
      "TS",
    );
    expect(screen.getByText("Showing 1–8 of 10 cases")).toBeVisible();
    expect(visibleNumbers()[0]).toBe("TS 101/2026");
    await user.clear(screen.getByRole("textbox", { name: "Search cases" }));
    await user.type(
      screen.getByRole("textbox", { name: "Search cases" }),
      "river",
    );
    expect(visibleNumbers()).toEqual([
      "TS 101/2026",
      "TS 102/2026",
      "TS 103/2026",
    ]);
    expect(screen.getByText("Showing 1–3 of 3 cases")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Reset" }));
    expect(screen.getByText("Showing 1–8 of 10 cases")).toBeVisible();
    expect(visibleNumbers()[0]).toBe("TS 101/2026");
  });

  it("keeps shared matters in the advocate case list and applies search to all cases", async () => {
    const { user } = await renderWorkspace(
      <Route path="/cases" element={<Cases />} />,
      {
        workspace: {
          cases: [
            caseFixture(),
            caseFixture({
              id: "shared",
              number: "TS 999/2026",
              party: "Shared Client",
              shared: true,
            }),
          ],
        },
      },
    );
    expect(visibleNumbers()).toEqual(["TS 100/2026", "TS 999/2026"]);
    await user.type(
      screen.getByRole("textbox", { name: "Search cases" }),
      "TS 100",
    );
    expect(visibleNumbers()).toEqual(["TS 100/2026"]);
  });
});
