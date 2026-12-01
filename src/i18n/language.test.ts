import { describe, expect, it } from "vitest";
import {
  readLanguagePreference,
  saveLanguagePreference,
  resolveLanguage,
} from "./language";
import {
  formatNumber,
  formatCurrency,
  formatDisplayDate,
  formatClock,
} from "./format";

describe("language preferences", () => {
  it("honors saved choices before browser language and falls back to English", () => {
    expect(resolveLanguage("en", ["bn-BD"])).toBe("en");
    expect(resolveLanguage("bn", ["en-US"])).toBe("bn");
    expect(resolveLanguage(null, ["bn-BD", "en"])).toBe("bn");
    expect(resolveLanguage("unsupported", ["fr", "bn-IN"])).toBe("bn");
    expect(resolveLanguage(null, ["fr"])).toBe("en");
  });
  it("keeps language usable when browser storage is denied", () => {
    const denied = {
      getItem() {
        throw new Error("Denied");
      },
      setItem() {
        throw new Error("Denied");
      },
    };
    expect(readLanguagePreference(denied, ["bn-BD"])).toBe("bn");
    expect(saveLanguagePreference("bn", denied)).toBe(false);
  });
  it("persists only a supported language preference", () => {
    const saved = new Map<string, string>();
    const storage = {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => {
        saved.set(key, value);
      },
    };
    expect(saveLanguagePreference("bn", storage)).toBe(true);
    expect(readLanguagePreference(storage, ["en-US"])).toBe("bn");
    expect([...saved.values()]).toEqual(["bn"]);
  });
});

describe("localized display values", () => {
  it("formats Bengali digits and BDT without changing numeric values", () => {
    expect(formatNumber(1234, {}, "bn")).toBe("১,২৩৪");
    expect(formatNumber(3, { minimumIntegerDigits: 2 }, "bn")).toBe("০৩");
    expect(formatCurrency(999, "bn")).toContain("৯৯৯");
    expect(formatCurrency(999, "bn")).toContain("৳");
  });
  it("uses Bengali Gregorian dates and readable 12-hour times", () => {
    expect(
      formatDisplayDate(
        "2026-10-29",
        { day: "numeric", month: "long", year: "numeric" },
        "bn",
      ),
    ).toMatch(/২৯.*অক্টোবর.*২০২৬/);
    expect(formatClock("14:05", "bn")).toBe("২:০৫ অপরাহ্ণ");
    expect(formatClock("00:05", "bn")).toBe("১২:০৫ পূর্বাহ্ণ");
    expect(formatClock("14:05", "en")).toBe("2:05 PM");
    expect(formatClock("", "bn")).toBe("");
  });
});
