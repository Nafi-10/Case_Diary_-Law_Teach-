import { expect, test } from "@playwright/test";

test("loads workspace and form chunks only when visited, preserving navigation while loading", async ({
  page,
}) => {
  const scripts: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "script") scripts.push(request.url());
  });
  await page.goto("/signin");
  await expect(
    page.getByRole("heading", { name: "Open your Advocate workspace" }),
  ).toBeVisible();
  expect(scripts.some((url) => /\/Auth-[^/]+\.js/.test(url))).toBe(true);
  expect(
    scripts.some((url) =>
      /\/(Shell|Dashboard|CaseForm|Documents)-[^/]+\.js/.test(url),
    ),
  ).toBe(false);
  await page.getByRole("button", { name: "Sign in to advocate demo" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Good");
  expect(scripts.some((url) => /\/Shell-[^/]+\.js/.test(url))).toBe(true);
  expect(scripts.some((url) => /\/CaseForm-[^/]+\.js/.test(url))).toBe(false);

  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/assets/CaseForm-*.js", async (route) => {
    await gate;
    await route.continue();
  });
  const formRequest = page.waitForRequest(/\/CaseForm-[^/]+\.js/);
  await page.getByRole("link", { name: "Add new case", exact: true }).click();
  await formRequest;
  try {
    await expect(
      page.getByRole("status").filter({ hasText: "Loading your page" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Account menu" }),
    ).toBeVisible();
    expect(page.url()).toContain("/cases/new");
  } finally {
    release();
  }
  await expect(
    page.getByRole("heading", { name: "Add a new case" }),
  ).toBeVisible();
});
