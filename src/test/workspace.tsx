import "@testing-library/jest-dom/vitest";
import type { ReactNode } from "react";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach } from "vitest";
import { MemoryRouter, Routes } from "react-router-dom";
import { createDemo } from "../data/demo";
import { StoreProvider } from "../store";
import { createMemoryStorage } from "../storage/memoryStorage";
import type { AccountType, CaseRecord, WorkspaceData } from "../types";

afterEach(cleanup);

export function caseFixture(overrides: Partial<CaseRecord> = {}): CaseRecord {
  return {
    id: "case-1",
    number: "TS 100/2026",
    party: "Example Client",
    opposite: "Example Respondent",
    court: "District Court, Dhaka",
    type: "Civil",
    status: "Active",
    hearing: "2026-11-10",
    time: "10:00",
    proceeding: "Argument hearing",
    advocate: "Test Advocate",
    filed: "2026-01-10",
    notes: "Original case notes",
    updated: "2026-10-01",
    history: [],
    ...overrides,
  };
}

export async function renderWorkspace(
  routes: ReactNode,
  {
    path = "/cases",
    account = "advocate",
    workspace = {},
    applyAccept = true,
  }: {
    path?: string;
    account?: AccountType;
    workspace?: Partial<WorkspaceData>;
    applyAccept?: boolean;
  } = {},
) {
  const current = {
    ...createDemo(account),
    cases: [],
    documents: [],
    tasks: [],
    reminders: [],
    activity: [],
    ...workspace,
  };
  const storage = createMemoryStorage({
    version: 2,
    account,
    workspaces: {
      advocate: current,
    },
  });
  const view = render(
    <StoreProvider storage={storage}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>{routes}</Routes>
      </MemoryRouter>
    </StoreProvider>,
  );
  await waitFor(() => {
    if (screen.queryByText("Opening your saved workspace…"))
      throw new Error("Workspace has not hydrated yet");
  });
  return { ...view, storage, user: userEvent.setup({ applyAccept }) };
}
