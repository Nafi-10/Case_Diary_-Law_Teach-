import { describe, expect, it } from "vitest";
import { getSectionGuide } from "./sectionGuides";

describe("section guide routing", () => {
  it.each([
    ["/", "Dashboard"],
    ["/cases", "My Cases"],
    ["/calendar", "Calendar"],
    ["/reminders", "Reminders"],
    ["/documents", "Documents"],
    ["/tasks", "Tasks"],
    ["/reports", "Reports"],
    ["/team", "Team & Collaboration"],
    ["/billing", "Subscription & Billing"],
    ["/profile", "Advocate Profile"],
    ["/settings", "Settings"],
    ["/about", "About Case Diary"],
    ["/help", "Help & Support"],
    ["/pricing", "Pricing"],
  ])("keeps the complete %s guide available", (path, title) => {
    const guide = getSectionGuide(path);
    expect(guide?.title).toBe(title);
    expect(guide?.overview).toBeTruthy();
    expect(guide?.purpose).toBeTruthy();
    expect(guide?.steps.length).toBeGreaterThan(0);
    expect(guide?.benefits.length).toBeGreaterThan(0);
    expect(guide?.note).toBeTruthy();
  });

  it("distinguishes case creation, editing and details", () => {
    expect(getSectionGuide("/cases/new")?.title).toBe("Add a new case");
    expect(getSectionGuide("/cases/case-123/edit")?.title).toBe("Edit a case");
    expect(getSectionGuide("/cases/case-123")?.title).toBe("Case workspace");
  });

  it("normalizes trailing slashes for direct and nested workspace routes", () => {
    for (const path of [
      "/pricing",
      "/cases/new",
      "/cases/123",
      "/cases/123/edit",
      "/team",
      "/profile",
    ]) {
      expect(getSectionGuide(`${path}///`)).toBe(getSectionGuide(path));
    }
  });

  it.each([
    "/signin",
    "/register",
    "/welcome",
    "/shared",
    "/unknown",
    "/cases/123/unknown",
  ])("does not show an unrelated guide on %s", (path) =>
    expect(getSectionGuide(path)).toBeUndefined(),
  );
});
