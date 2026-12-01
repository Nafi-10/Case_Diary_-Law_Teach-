// @vitest-environment jsdom
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { Route } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import { i18n, i18nReady } from "../../i18n";
import { installDialogSupport } from "../../test/dialog";
import { caseFixture, renderWorkspace } from "../../test/workspace";
import { CalendarPage } from "../calendar/CalendarPage";
import { Documents } from "../documents/Documents";
import { CaseDetails } from "./CaseDetails";
import { CaseForm } from "./CaseForm";

installDialogSupport();

beforeEach(async () => {
  await i18nReady;
  await i18n.loadNamespaces(["cases", "documents", "calendar"]);
  await i18n.changeLanguage("bn");
});

describe("Bangla casework", () => {
  it("keeps form edits and canonical values when the language changes before saving", async () => {
    const { user, storage } = await renderWorkspace(
      <>
        <Route path="/cases/:id/edit" element={<CaseForm />} />
        <Route path="/cases/:id" element={<CaseDetails />} />
      </>,
      { path: "/cases/case-1/edit", workspace: { cases: [caseFixture()] } },
    );
    expect(
      await screen.findByRole("heading", { name: "মামলা সম্পাদনা করুন" }),
    ).toBeVisible();
    const caseType = screen.getByLabelText("মামলার ধরন");
    expect(
      within(caseType).getByRole("option", { name: "পারিবারিক" }),
    ).toHaveValue("Family");
    await user.selectOptions(caseType, "Family");
    await user.selectOptions(
      screen.getByLabelText("অবস্থা", { exact: true }),
      "Pending",
    );
    await user.clear(screen.getByLabelText("মামলার ব্যক্তিগত নোট"));
    await user.type(
      screen.getByLabelText("মামলার ব্যক্তিগত নোট"),
      "Keep this note unchanged",
    );

    await act(async () => {
      await i18n.changeLanguage("en");
    });

    expect(screen.getByLabelText("Case type")).toHaveValue("Family");
    expect(screen.getByLabelText("Status", { exact: true })).toHaveValue(
      "Pending",
    );
    expect(screen.getByLabelText("Private case notes")).toHaveValue(
      "Keep this note unchanged",
    );
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(async () => {
      expect(
        (await storage.load())!.workspaces.advocate.cases[0],
      ).toMatchObject({
        type: "Family",
        status: "Pending",
        notes: "Keep this note unchanged",
        party: "Example Client",
        court: "District Court, Dhaka",
        number: "TS 100/2026",
      });
    });
  });

  it("localizes document choices and validation without changing stored categories", async () => {
    const { user, storage } = await renderWorkspace(
      <Route path="/documents" element={<Documents />} />,
      { path: "/documents?upload=1", applyAccept: false },
    );
    const dialog = await screen.findByRole("dialog", {
      name: "আপনার সংগ্রহে যোগ করুন",
    });
    const category = within(dialog).getByLabelText("বিভাগ", { exact: true });
    expect(
      within(category).getByRole("option", { name: "সাক্ষ্যপ্রমাণ" }),
    ).toHaveValue("Evidence");
    await user.selectOptions(category, "Evidence");
    await user.upload(
      within(dialog).getByLabelText("নথি বেছে নিন"),
      new File(["invalid"], "original-name.exe", {
        type: "application/octet-stream",
      }),
    );
    fireEvent.submit(
      within(dialog)
        .getByRole("button", { name: "এই ডিভাইসে ফাইল যোগ করুন" })
        .closest("form")!,
    );
    expect(within(dialog).getByRole("alert")).toHaveTextContent(
      "PDF, Word, JPG, PNG বা TXT ফাইল বেছে নিন।",
    );
    expect(within(dialog).getByText("১টি ফাইল বেছে নেওয়া হয়েছে")).toBeVisible();
    expect((await storage.load())!.workspaces.advocate.documents).toHaveLength(
      0,
    );

    await act(async () => {
      await i18n.changeLanguage("en");
    });

    expect(
      within(dialog).getByLabelText("Category", { exact: true }),
    ).toHaveValue("Evidence");
    expect(within(dialog).getByRole("alert")).toHaveTextContent(
      "Choose PDF, Word, JPG, PNG, or TXT files.",
    );
  });

  it("shows Bangla calendar controls and counts while preserving case information", async () => {
    const { user } = await renderWorkspace(
      <Route path="/calendar" element={<CalendarPage />} />,
      {
        path: "/calendar?date=2026-11-10",
        workspace: { cases: [caseFixture()] },
      },
    );
    expect(
      await screen.findByRole("heading", { name: "শুনানির ক্যালেন্ডার" }),
    ).toBeVisible();
    expect(screen.getByText("১টি শুনানি · ০টি স্মরণবার্তা")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "দিন" }));
    expect(screen.getByLabelText("একটি দিন বেছে নিন")).toHaveValue(
      "2026-11-10",
    );
    expect(
      screen.getByRole("heading", {
        name: "Example Client বনাম Example Respondent",
      }),
    ).toBeVisible();
    expect(screen.getByText("TS 100/2026 · Argument hearing")).toBeVisible();
    await act(async () => {
      await i18n.changeLanguage("en");
    });
    await user.click(screen.getByRole("button", { name: "Month" }));
    expect(screen.getByText("1 hearing · 0 reminders")).toBeVisible();
    expect(
      screen.getByRole("button", {
        name: /1 hearing, 0 reminders\. Show schedule/,
      }),
    ).toBeVisible();
    fireEvent.change(screen.getByLabelText("Select a day"), {
      target: { value: "2030-05-16" },
    });
    expect(screen.getByText("May 2030")).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: "Next calendar period" }),
    );
    expect(screen.getByLabelText("Select a day")).toHaveValue("2030-06-01");
  });
});
