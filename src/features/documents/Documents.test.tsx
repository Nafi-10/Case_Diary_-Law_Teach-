// @vitest-environment jsdom
import { Blob as NodeBlob, File as NodeFile } from "node:buffer";
import { URL as NodeURL } from "node:url";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { Route } from "react-router-dom";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { caseFixture, renderWorkspace } from "../../test/workspace";
import { installDialogSupport } from "../../test/dialog";
import type { DocumentRecord } from "../../types";
import { Documents } from "./Documents";

const routes = <Route path="/documents" element={<Documents />} />;
installDialogSupport();
beforeAll(() => {
  // jsdom files are not structured-cloneable by Node. Use Node's real Web File
  // and Blob implementations so the real storage adapter preserves file bytes.
  vi.stubGlobal("Blob", NodeBlob);
  vi.stubGlobal("File", NodeFile);
  vi.stubGlobal(
    "URL",
    class extends URL {
      static createObjectURL(blob: Blob | MediaSource) {
        if (!(blob instanceof NodeBlob))
          throw new TypeError("Component tests support Blob URLs only.");
        return NodeURL.createObjectURL(blob);
      }
      static revokeObjectURL = NodeURL.revokeObjectURL;
    },
  );
});
afterAll(() => vi.unstubAllGlobals());

function submitUpload(dialog: HTMLElement) {
  // user-event exposes the selected FileList, but jsdom's native required-file
  // validation reads a separate internal list. Dispatch the form boundary event.
  fireEvent.submit(
    within(dialog)
      .getByRole("button", { name: "Add files locally" })
      .closest("form")!,
  );
}
const samples: DocumentRecord[] = [
  {
    id: "order",
    name: "Sample court order.txt",
    caseId: "case-1",
    category: "Court Orders",
    size: 10,
    date: "2026-10-01",
    uploader: "Test Advocate",
    mime: "text/plain",
    sample: true,
  },
  {
    id: "evidence",
    name: "Sample evidence.txt",
    caseId: "case-2",
    category: "Evidence",
    size: 20,
    date: "2026-10-02",
    uploader: "Other Advocate",
    mime: "text/plain",
    sample: true,
  },
];

describe("Documents", () => {
  it("uploads a valid document with its selected case and category and previews it", async () => {
    const { user, storage } = await renderWorkspace(routes, {
      path: "/documents",
      workspace: { cases: [caseFixture()] },
    });
    await user.click(screen.getByRole("button", { name: "Upload document" }));
    const dialog = screen.getByRole("dialog", { name: "Add to your library" });
    const file = new File(["Sample order contents"], "order.txt", {
      type: "text/plain",
    });
    await user.upload(within(dialog).getByLabelText("Select documents"), file);
    await user.selectOptions(
      within(dialog).getByLabelText("Related case"),
      "case-1",
    );
    await user.selectOptions(
      within(dialog).getByLabelText("Category", { exact: true }),
      "Evidence",
    );
    submitUpload(dialog);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    const card = screen.getByRole("article");
    expect(
      within(card).getByRole("heading", { name: "order.txt" }),
    ).toBeVisible();
    expect(within(card).getByText("TS 100/2026 · Evidence")).toBeVisible();
    expect(within(card).getByText("Local file")).toBeVisible();
    await waitFor(async () => {
      const saved = (await storage.load())!.workspaces.advocate.documents;
      expect(saved).toHaveLength(1);
      expect(saved[0]).toMatchObject({
        name: "order.txt",
        caseId: "case-1",
        category: "Evidence",
        mime: "text/plain",
        size: 21,
      });
      expect(await saved[0].file!.text()).toBe("Sample order contents");
    });

    await user.click(screen.getByRole("button", { name: "Preview order.txt" }));
    const preview = screen.getByRole("dialog", { name: "order.txt" });
    const frame = await within(preview).findByTitle("order.txt");
    expect(frame).toHaveAttribute("src", expect.stringMatching(/^blob:/));
    expect(frame).toHaveAttribute("sandbox", "");
    expect(
      within(preview).getByRole("button", { name: "Download" }),
    ).toBeEnabled();
    await user.click(within(preview).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "order.txt" })).toBeVisible();
  });

  it.each([
    {
      name: "unsupported executable",
      filename: "unsafe.exe",
      type: "application/octet-stream",
      bytes: 8,
      error: /Choose PDF, Word, JPG, PNG, or TXT files/i,
    },
    {
      name: "file exceeding 10 MB",
      filename: "large.pdf",
      type: "application/pdf",
      bytes: 10 * 1024 * 1024 + 1,
      error: /10 MB or smaller/i,
    },
    {
      name: "file whose declared type conflicts with its extension",
      filename: "sample.png",
      type: "text/plain",
      bytes: 8,
      error: /file type does not match its extension/i,
    },
  ])(
    "rejects $name without adding it to the library",
    async ({ filename, type, bytes, error }) => {
      const { user, storage } = await renderWorkspace(routes, {
        path: "/documents?upload=1",
        applyAccept: false,
      });
      const dialog = screen.getByRole("dialog", {
        name: "Add to your library",
      });
      await user.upload(
        within(dialog).getByLabelText("Select documents"),
        new File([new Uint8Array(bytes)], filename, { type }),
      );
      submitUpload(dialog);

      expect(within(dialog).getByRole("alert")).toHaveTextContent(error);
      expect(dialog).toBeVisible();
      expect(
        (await storage.load())?.workspaces.advocate.documents,
      ).toHaveLength(0);
      await user.upload(
        within(dialog).getByLabelText("Select documents"),
        new File(["Allowed"], "allowed.txt", { type: "text/plain" }),
      );
      expect(within(dialog).queryByRole("alert")).not.toBeInTheDocument();
      submitUpload(dialog);
      expect(
        screen.getByRole("heading", { name: "allowed.txt" }),
      ).toBeVisible();
      expect(
        screen.queryByRole("heading", { name: filename }),
      ).not.toBeInTheDocument();
    },
  );

  it.each([
    ["sample.png", "image/png", "text/plain", "Sample text"],
    ["sample.jpg", "image/svg+xml", "image/svg+xml", "Sample content"],
    ["sample.txt", "text/plain", "text/html", "Sample text"],
    ["sample.pdf", "application/pdf", "application/pdf", "Sample text"],
    ["sample.png", "image/png", "image/png", "Sample text"],
    ["sample.docx", "application/pdf", "application/pdf", "%PDF-1.7"],
    ["sample.txt", "", "", "Sample text"],
  ])(
    "keeps saved %s (%s in the record, %s on the blob) download-only when preview checks fail",
    async (name, mime, blobType, contents) => {
      const { user } = await renderWorkspace(routes, {
        path: "/documents",
        workspace: {
          documents: [
            {
              ...samples[0],
              name,
              mime,
              sample: false,
              file: new Blob([contents], { type: blobType }),
            },
          ],
        },
      });
      await user.click(screen.getByRole("button", { name: `Preview ${name}` }));
      const dialog = screen.getByRole("dialog", { name });
      expect(
        await within(dialog).findByText("Ready to download"),
      ).toBeVisible();
      expect(dialog.querySelector("iframe, img")).toBeNull();
      expect(
        within(dialog).getByRole("button", { name: "Download" }),
      ).toBeEnabled();
    },
  );

  it.each([
    ["photo.JPG", "image/jpeg", [255, 216, 255, 224], "img"],
    ["sample.png", "image/png", [137, 80, 78, 71, 13, 10, 26, 10], "img"],
    [
      "order.pdf",
      "application/pdf",
      [37, 80, 68, 70, 45, 49, 46, 55],
      "iframe",
    ],
  ])(
    "previews %s with its matching type and header",
    async (name, mime, header, element) => {
      const { user } = await renderWorkspace(routes, {
        path: "/documents",
        workspace: {
          documents: [
            {
              ...samples[0],
              name,
              mime,
              sample: false,
              file: new Blob([Uint8Array.from(header)], { type: mime }),
            },
          ],
        },
      });
      await user.click(screen.getByRole("button", { name: `Preview ${name}` }));
      const dialog = screen.getByRole("dialog", { name });
      await waitFor(() =>
        expect(dialog.querySelector(element)).toHaveAttribute(
          "src",
          expect.stringMatching(/^blob:/),
        ),
      );
      if (element === "iframe")
        expect(dialog.querySelector("iframe")).toHaveAttribute("sandbox", "");
    },
  );

  it("filters the library, resets an empty result, and retains results when switching to list view", async () => {
    const { user } = await renderWorkspace(routes, {
      path: "/documents?case=case-1",
      workspace: {
        cases: [
          caseFixture(),
          caseFixture({ id: "case-2", number: "TS 200/2026" }),
        ],
        documents: samples,
      },
    });
    expect(
      screen.getByRole("heading", { name: "Sample court order.txt" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("heading", { name: "Sample evidence.txt" }),
    ).not.toBeInTheDocument();
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Document category" }),
      "Evidence",
    );
    expect(
      screen.getByRole("heading", { name: "No documents found" }),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Reset filters" }));
    expect(screen.getAllByRole("article")).toHaveLength(2);

    await user.type(
      screen.getByRole("textbox", { name: "Search documents" }),
      "EVIDENCE",
    );
    expect(screen.getAllByRole("article")).toHaveLength(1);
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Uploader filter" }),
      "Test Advocate",
    );
    expect(
      screen.getByRole("heading", { name: "No documents found" }),
    ).toBeVisible();
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Uploader filter" }),
      "Other Advocate",
    );
    expect(screen.getAllByRole("article")).toHaveLength(1);
    await user.type(screen.getByLabelText("Upload date filter"), "2026-10-01");
    expect(
      screen.getByRole("heading", { name: "No documents found" }),
    ).toBeVisible();
    await user.clear(screen.getByLabelText("Upload date filter"));
    await user.type(screen.getByLabelText("Upload date filter"), "2026-10-02");
    expect(screen.getAllByRole("article")).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "List view" }));
    const table = screen.getByRole("table");
    expect(within(table).getAllByRole("row")).toHaveLength(2);
    expect(within(table).getByText("Sample evidence.txt")).toBeVisible();
    expect(within(table).getByText("TS 200/2026")).toBeVisible();
    expect(
      within(table).queryByText("Sample court order.txt"),
    ).not.toBeInTheDocument();
  });

  it("opens an explicitly labeled sample preview without requiring an uploaded file", async () => {
    const { user } = await renderWorkspace(routes, {
      path: "/documents",
      workspace: { documents: samples },
    });
    await user.click(
      screen.getByRole("button", { name: "Preview Sample court order.txt" }),
    );

    const dialog = screen.getByRole("dialog", {
      name: "Sample court order.txt",
    });
    expect(
      within(dialog).getByText(/Court Orders · Sample document/),
    ).toBeVisible();
    expect(
      within(dialog).getByText(
        /This is sample content for the interface preview/,
      ),
    ).toBeVisible();
    expect(
      within(dialog).getByRole("button", { name: "Download" }),
    ).toBeEnabled();
    await user.click(
      within(dialog).getByRole("button", { name: "Close dialog" }),
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
