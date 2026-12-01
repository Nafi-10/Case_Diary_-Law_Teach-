// @vitest-environment jsdom
import { Suspense, useState } from "react";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { afterEach, expect, it, vi } from "vitest";
import { useTranslation } from "react-i18next";
import type { BackendModule, ReadCallback } from "i18next";
import { i18n } from "./index";
import { LanguageSwitcher } from "./LanguageSwitcher";

function failCatalog(namespace: string) {
  const backend = i18n.services.backendConnector.backend as BackendModule;
  const read = backend.read.bind(backend);
  let failing = true;
  const requests = vi
    .spyOn(backend, "read")
    .mockImplementation(
      (language: string, requested: string, callback: ReadCallback) => {
        if (language === "bn" && requested === namespace && failing)
          callback(new Error("Catalog is offline"), false);
        else read(language, requested, callback);
      },
    );
  i18n.removeResourceBundle("bn", namespace);
  // Simulate a cold route, including the connector's record of a previous load.
  delete i18n.services.backendConnector.state[`bn|${namespace}`];
  return {
    requests,
    recover: () => {
      failing = false;
    },
  };
}

function DraftPage() {
  const { t } = useTranslation("tasks");
  const [draft, setDraft] = useState("");
  return (
    <>
      <h1>{t("MAKE SPACE FOR PROGRESS")}</h1>
      <input
        aria-label="Draft note"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
      />
    </>
  );
}

afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  // Reset only this fixture's failed connector entries before restoring resources.
  for (const namespace of ["common", "tasks"])
    if (i18n.services.backendConnector.state[`bn|${namespace}`] < 0)
      i18n.services.backendConnector.state[`bn|${namespace}`] = 0;
  await i18n.reloadResources(["bn"], ["common", "tasks"]);
});

it("finishes English namespace reads after the requesting component's render", async () => {
  const backend = i18n.services.backendConnector.backend as BackendModule;
  let delivered = false;
  const loaded = new Promise<void>((resolve) => {
    backend.read("en", "cases", () => {
      delivered = true;
      resolve();
    });
  });
  expect(delivered).toBe(false);
  await loaded;
  expect(delivered).toBe(true);
});

it("retries a failed route catalog, keeps the fallback on failure, and updates the page without losing its draft", async () => {
  await i18n.changeLanguage("bn");
  const catalog = failCatalog("tasks");
  const user = userEvent.setup();
  render(
    <>
      <LanguageSwitcher />
      <Suspense fallback={<p>Loading demo</p>}>
        <DraftPage />
      </Suspense>
    </>,
  );
  expect(
    await screen.findByRole("heading", { name: "MAKE SPACE FOR PROGRESS" }),
  ).toBeVisible();
  const draft = screen.getByLabelText("Draft note");
  await user.type(draft, "Keep my English draft");
  expect(screen.getByRole("status")).toHaveTextContent(
    "কিছু বাংলা অনুবাদ লোড করা যায়নি",
  );

  await user.click(
    screen.getByRole("button", { name: "অনুবাদ আবার লোড করুন" }),
  );
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "অনুবাদ আবার লোড করুন" }),
    ).toBeEnabled(),
  );
  expect(screen.getByRole("status")).toHaveTextContent(
    "কিছু বাংলা অনুবাদ লোড করা যায়নি",
  );
  expect(
    catalog.requests.mock.calls.filter(
      ([language, namespace]) => language === "bn" && namespace === "tasks",
    ),
  ).toHaveLength(2);

  catalog.recover();
  await user.click(
    screen.getByRole("button", { name: "অনুবাদ আবার লোড করুন" }),
  );
  expect(
    await screen.findByRole("heading", { name: "কাজ এগিয়ে নিন" }),
  ).toBeVisible();
  await waitFor(() =>
    expect(screen.queryByRole("status")).not.toBeInTheDocument(),
  );
  expect(screen.getByLabelText("Draft note")).toBe(draft);
  expect(draft).toHaveValue("Keep my English draft");
  expect(i18n.language).toBe("bn");
});

it("shows and recovers a common catalog failure recorded before the switcher mounts", async () => {
  const catalog = failCatalog("common");
  await act(async () => {
    await i18n.changeLanguage("bn");
    // Removing a fixture bundle also removes its namespace from i18next's list.
    await i18n.loadNamespaces("common");
  });
  const user = userEvent.setup();
  render(<LanguageSwitcher />);
  const language = screen.getByRole("combobox", { name: "Language" });
  expect(language).toHaveValue("bn");
  expect(screen.getByRole("status")).toHaveTextContent(
    "Some Bangla translations could not be loaded.",
  );

  catalog.recover();
  await user.click(screen.getByRole("button", { name: "Retry translations" }));
  expect(await screen.findByRole("combobox", { name: "ভাষা" })).toBe(language);
  await waitFor(() =>
    expect(screen.queryByRole("status")).not.toBeInTheDocument(),
  );
  expect(i18n.hasResourceBundle("bn", "common")).toBe(true);
});
