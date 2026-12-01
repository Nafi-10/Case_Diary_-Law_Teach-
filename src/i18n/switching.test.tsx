// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { afterEach, expect, it, vi } from "vitest";
import { i18n, changeLanguage } from "./index";
import { LANGUAGE_STORAGE_KEY } from "./language";
import { LanguageSwitcher } from "./LanguageSwitcher";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

it("keeps the previous language and preference when a translation chunk fails", async () => {
  localStorage.setItem(LANGUAGE_STORAGE_KEY, "en");
  // i18next reports backend failures through the callback while its Promise resolves.
  vi.spyOn(i18n, "reloadResources").mockImplementation(
    (_languages, _namespaces, callback) => {
      (callback as ((error?: unknown) => void) | undefined)?.(
        new Error("Offline"),
      );
      return Promise.resolve();
    },
  );
  await expect(changeLanguage("bn")).rejects.toThrow("Offline");
  expect(i18n.language).toBe("en");
  expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("en");
});

it("switches accessible controls, document language and saved preference", async () => {
  render(<LanguageSwitcher />);
  const user = userEvent.setup();
  await user.selectOptions(
    screen.getByRole("combobox", { name: "Language" }),
    "bn",
  );
  await waitFor(() =>
    expect(screen.getByRole("combobox", { name: "ভাষা" })).toBeEnabled(),
  );
  expect(document.documentElement).toHaveAttribute("lang", "bn");
  expect(document.documentElement).toHaveAttribute("dir", "ltr");
  expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("bn");
  expect(i18n.t("Fallback for {{name}}", { name: "রহিম" })).toBe(
    "Fallback for রহিম",
  );
});

it("allows a tab-only switch when saving the preference is denied", async () => {
  render(<LanguageSwitcher />);
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("Denied");
  });
  await userEvent
    .setup()
    .selectOptions(screen.getByRole("combobox", { name: "Language" }), "bn");
  expect(await screen.findByRole("status")).toHaveTextContent(
    "এই ট্যাবে ভাষা পরিবর্তন হয়েছে",
  );
  expect(document.documentElement).toHaveAttribute("lang", "bn");
});
