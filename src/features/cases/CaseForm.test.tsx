// @vitest-environment jsdom
import { screen, waitFor } from "@testing-library/react";
import { Route } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { caseFixture, renderWorkspace } from "../../test/workspace";
import { CaseDetails } from "./CaseDetails";
import { CaseForm } from "./CaseForm";

const routes = (
  <>
    <Route path="/cases/new" element={<CaseForm />} />
    <Route path="/cases/:id/edit" element={<CaseForm />} />
    <Route path="/cases/:id" element={<CaseDetails />} />
  </>
);

async function fillRequired(
  user: Awaited<ReturnType<typeof renderWorkspace>>["user"],
  number = "TS 200/2026",
) {
  await user.click(screen.getByLabelText("Case number *"));
  await user.paste(number);
  await user.click(screen.getByLabelText("Court *"));
  await user.paste("Family Court, Dhaka");
  await user.click(screen.getByLabelText(/^Party name/));
  await user.paste("New Client");
  await user.click(screen.getByLabelText(/^Opposite party name/));
  await user.paste("New Respondent");
}

describe("CaseForm", () => {
  it("assigns a new case to the advocate and shows no time until a hearing is scheduled", async () => {
    const { user, storage } = await renderWorkspace(routes, {
      path: "/cases/new",
    });
    expect(
      screen.getByLabelText("Responsible advocate / team member"),
    ).toHaveValue("Ahmed Rahman");
    expect(screen.getByLabelText("Hearing time (Bangladesh)")).toBeDisabled();
    await fillRequired(user);
    await user.click(screen.getByRole("button", { name: "Create case" }));
    expect(
      await screen.findByRole("heading", {
        name: "New Client vs. New Respondent",
      }),
    ).toBeVisible();
    expect(screen.getByText("Not scheduled", { exact: true })).toBeVisible();
    expect(screen.queryByText(/· Bangladesh time/)).not.toBeInTheDocument();
    await waitFor(async () => {
      expect(
        (await storage.load())?.workspaces.advocate.cases[0],
      ).toMatchObject({
        advocate: "Ahmed Rahman",
        hearing: "",
        time: "",
      });
    });
  });

  it.each([
    ["2026-11-10", "", false],
    ["", "10:00", false],
    ["2026-11-10", "10:00", true],
  ] as const)(
    "shows a hearing clock only when both date %s and time %s are set",
    async (hearing, time, showTime) => {
      await renderWorkspace(routes, {
        path: "/cases/case-1",
        workspace: { cases: [caseFixture({ hearing, time })] },
      });
      expect(Boolean(screen.queryByText(/· Bangladesh time/))).toBe(showTime);
    },
  );

  it("rejects whitespace-only required details without creating a case", async () => {
    const { user, storage } = await renderWorkspace(routes, {
      path: "/cases/new",
    });
    await fillRequired(user, "   ");

    await user.click(screen.getByRole("button", { name: "Create case" }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      /case number, court, and both party names/i,
    );
    expect(
      screen.getByRole("heading", { name: "Add a new case" }),
    ).toBeVisible();
    expect((await storage.load())?.workspaces.advocate.cases).toHaveLength(0);
  });

  it("rejects an existing case number despite casing and surrounding spaces", async () => {
    const { user, storage } = await renderWorkspace(routes, {
      path: "/cases/new",
      workspace: { cases: [caseFixture()] },
    });
    await fillRequired(user, "  ts 100/2026  ");

    await user.click(screen.getByRole("button", { name: "Create case" }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      /case number already exists/i,
    );
    expect((await storage.load())?.workspaces.advocate.cases).toHaveLength(1);
  });

  it("creates trimmed case details, hearing history and its preparation reminder", async () => {
    const { user, storage } = await renderWorkspace(routes, {
      path: "/cases/new",
    });
    await fillRequired(user, "  TS 200/2026  ");
    await user.type(
      screen.getByLabelText("Previous hearing date", { exact: false }),
      "2026-10-01",
    );
    await user.click(screen.getByLabelText("Previous hearing notes"));
    await user.paste("Documents received");
    await user.type(screen.getByLabelText("Next hearing date"), "2026-11-10");
    await user.click(screen.getByLabelText("Private case notes"));
    await user.paste("Prepare witness statement");

    await user.click(screen.getByRole("button", { name: "Create case" }));

    expect(
      await screen.findByRole("heading", {
        name: "New Client vs. New Respondent",
      }),
    ).toBeVisible();
    expect(screen.getByText("Prepare witness statement")).toBeVisible();
    await waitFor(async () => {
      const saved = (await storage.load())!.workspaces.advocate;
      expect(saved.cases).toHaveLength(1);
      expect(saved.cases[0]).toMatchObject({
        number: "TS 200/2026",
        party: "New Client",
        court: "Family Court, Dhaka",
        hearing: "2026-11-10",
        history: [
          {
            date: "2026-10-01",
            notes: "Documents received",
            next: "2026-11-10",
          },
        ],
      });
      expect(saved.reminders).toEqual([
        expect.objectContaining({
          caseId: saved.cases[0].id,
          date: "2026-11-10",
          time: "09:00",
          done: false,
        }),
      ]);
    });
    await user.click(screen.getByRole("tab", { name: "Hearing history" }));
    expect(screen.getByText("Documents received")).toBeVisible();
  });

  it("edits an existing case in place while preserving its hearing history", async () => {
    const original = caseFixture({
      history: [
        {
          id: "hearing-1",
          date: "2026-09-01",
          proceeding: "Evidence filed",
          notes: "Keep this record",
          next: "2026-11-10",
          author: "Test Advocate",
          created: "2026-09-01",
        },
      ],
    });
    const { user, storage } = await renderWorkspace(routes, {
      path: "/cases/case-1/edit",
      workspace: { cases: [original] },
    });
    expect(screen.getByLabelText("Case number *")).toHaveValue("TS 100/2026");
    expect(screen.getByLabelText(/^Previous hearing date/)).toHaveAttribute(
      "readonly",
    );
    await user.clear(screen.getByLabelText("Private case notes"));
    await user.paste("Updated client instructions");
    await user.selectOptions(
      screen.getByLabelText("Status", { exact: true }),
      "Pending",
    );

    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(
      await screen.findByText("Updated client instructions"),
    ).toBeVisible();
    await waitFor(async () => {
      const saved = (await storage.load())!.workspaces.advocate;
      expect(saved.cases).toHaveLength(1);
      expect(saved.cases[0]).toMatchObject({
        id: "case-1",
        number: "TS 100/2026",
        status: "Pending",
        history: original.history,
      });
      expect(saved.reminders).toHaveLength(0);
    });
    await user.click(screen.getByRole("tab", { name: "Hearing history" }));
    expect(screen.getByText("Keep this record")).toBeVisible();
  });

  it("blocks a new active case when the plan allowance is full", async () => {
    const { user, storage } = await renderWorkspace(routes, {
      path: "/cases/new",
      workspace: {
        plan: "Free",
        cases: Array.from({ length: 4 }, (_, i) =>
          caseFixture({ id: `full-${i}`, number: `TS ${i}/2026` }),
        ),
      },
    });
    await fillRequired(user);

    await user.click(screen.getByRole("button", { name: "Create case" }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      /active-case allowance is full/i,
    );
    expect((await storage.load())?.workspaces.advocate.cases).toHaveLength(4);
  });
});
