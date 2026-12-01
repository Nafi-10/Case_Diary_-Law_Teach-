import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

async function openDemo(page: Page) {
  await page.goto("/signin");
  await page.getByRole("button", { name: "Sign in to advocate demo" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Good");
  await saved(page);
}

async function saved(page: Page) {
  await expect(page.getByRole("banner").getByRole("status")).toHaveText(
    "Saved on this device",
  );
}

async function navigateWorkspace(page: Page, name: string) {
  const opener = page.getByRole("button", {
    name: "Open navigation",
    exact: true,
  });
  if (await opener.isVisible()) await opener.click();
  await page
    .getByRole("complementary", { name: "Main navigation" })
    .getByRole("link", { name: new RegExp(`^${name}(?: \\d+)?$`) })
    .click();
}

test("advocate creates a case, finds it through filters, and reloads its details", async ({
  page,
}) => {
  await openDemo(page);
  await navigateWorkspace(page, "My Cases");
  await page.getByRole("link", { name: "Add new case", exact: true }).click();
  await page.getByLabel("Case number *", { exact: true }).fill("E2E 901/2030");
  await page
    .getByLabel("Court *", { exact: true })
    .fill("District & Sessions Judge, Dhaka");
  await page.getByLabel(/^Party name \*/).fill("Demo claimant");
  await page
    .getByLabel("Opposite party name *", { exact: false })
    .fill("Demo respondent");
  await page.getByRole("button", { name: "Create case", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Demo claimant vs. Demo respondent",
  );
  await saved(page);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Demo claimant vs. Demo respondent",
  );
  await navigateWorkspace(page, "My Cases");
  await page
    .getByRole("textbox", { name: "Search cases", exact: true })
    .fill("E2E 901");
  await page.getByRole("tab", { name: "Active", exact: true }).click();
  await expect(page.getByRole("link", { name: /^E2E 901\/2030/ })).toHaveCount(
    1,
  );
  await expect(
    page.getByRole("link", { name: /^E2E 901\/2030/ }),
  ).toBeVisible();
  await page.getByRole("tab", { name: "Closed", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "No cases match your search" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Search cases", exact: true }),
  ).toHaveValue("");
  await expect(page.getByText(/Showing 1–8 of 28 cases/)).toBeVisible();
});

test("uploaded document survives refresh with its original download bytes", async ({
  page,
}) => {
  await openDemo(page);
  await navigateWorkspace(page, "Documents");
  await page
    .getByRole("button", { name: "Upload document", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "Add to your library" });
  const contents =
    "Case Diary automated upload — শুনানির নোট\nThe stored file must survive refresh.\n";
  await dialog.getByLabel("Select documents").setInputFiles({
    name: "journey-evidence.txt",
    mimeType: "text/plain",
    buffer: Buffer.from(contents),
  });
  await dialog
    .getByRole("combobox", { name: "Category", exact: true })
    .selectOption("Evidence");
  await dialog.getByRole("button", { name: "Add files locally" }).click();
  await expect(dialog).not.toBeVisible();
  await saved(page);
  await page.reload();
  await page
    .getByRole("textbox", { name: "Search documents" })
    .fill("journey-evidence");
  await page
    .getByLabel("Document category", { exact: true })
    .selectOption("Evidence");
  await expect(
    page.getByRole("heading", { name: "journey-evidence.txt", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Preview journey-evidence.txt" })
    .click();
  const preview = page.getByRole("dialog", { name: "journey-evidence.txt" });
  await expect(preview.locator("iframe")).toHaveAttribute("src", /^blob:/);
  await expect(preview.frameLocator("iframe").locator("body")).toContainText(
    "Case Diary automated upload — শুনানির নোট",
  );
  const downloadEvent = page.waitForEvent("download");
  await preview.getByRole("button", { name: "Download", exact: true }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("journey-evidence.txt");
  expect(await download.failure()).toBeNull();
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  expect(Buffer.concat(chunks).toString("utf8")).toBe(contents);
});

test("Advocate workspace edits survive reload and can be reset", async ({
  page,
}) => {
  await openDemo(page);
  await navigateWorkspace(page, "Settings");
  await page
    .getByRole("navigation", { name: "Settings sections" })
    .getByRole("button", { name: "Workspace", exact: true })
    .click();
  await page.getByLabel("Workspace name *").fill("My journey workspace");
  await page.getByRole("button", { name: "Save workspace" }).click();
  await saved(page);
  await page.reload();
  await page
    .getByRole("navigation", { name: "Settings sections" })
    .getByRole("button", { name: "Workspace", exact: true })
    .click();
  await expect(page.getByLabel("Workspace name *")).toHaveValue(
    "My journey workspace",
  );
  await page
    .getByRole("button", { name: "Data & privacy", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Reset demo workspace", exact: true })
    .click();
  await page
    .getByRole("dialog", { name: "Reset the demo?" })
    .getByRole("button", { name: "Reset workspace", exact: true })
    .click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await saved(page);
  await navigateWorkspace(page, "Settings");
  await page
    .getByRole("navigation", { name: "Settings sections" })
    .getByRole("button", { name: "Workspace", exact: true })
    .click();
  await expect(page.getByLabel("Workspace name *")).toHaveValue(
    "Rahman & Associates",
  );
});

test("public pricing offers Advocate plans and opens the focused account pages", async ({
  page,
}) => {
  await page.goto("/pricing");
  await expect(
    page.getByRole("heading", { name: "Room for what’s next." }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Plus", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Individuals & families" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Family", exact: true }),
  ).toHaveCount(0);
  const pro = page
    .locator("article.plan-card")
    .filter({ has: page.getByRole("heading", { name: "Pro", exact: true }) });
  await expect(pro).toContainText("5 separate logins");
  await expect(pro).toContainText("Owner + 4 colleagues");
  await expect(pro.locator(".plan-price")).toContainText("1,499");
  await expect(page.locator(".plan-access-summary")).toContainText(
    "Clients do not count toward the team limit.",
  );
  await expect(
    page.getByRole("contentinfo", { name: "Case Diary footer" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Start free", exact: true }).click();
  await expect(page).toHaveURL(/\/register\?plan=Free/);
  await expect(
    page.getByRole("heading", { name: "Create your Advocate workspace" }),
  ).toBeVisible();
  await expect(
    page.getByRole("contentinfo", { name: "Case Diary footer" }),
  ).toHaveCount(0);
  await page.goto("/signin");
  await expect(
    page.getByRole("heading", { name: "Open your Advocate workspace" }),
  ).toBeVisible();
  await expect(
    page.getByRole("contentinfo", { name: "Case Diary footer" }),
  ).toHaveCount(0);
});

test("section guides stay collapsed and workspace pages fit the viewport width", async ({
  page,
}) => {
  await openDemo(page);
  await navigateWorkspace(page, "My Cases");
  const guide = page.locator("details.section-guide");
  await expect(guide).toBeVisible();
  await expect(guide).not.toHaveAttribute("open");
  await guide.locator("summary").click();
  await expect(guide).toHaveAttribute("open", "");
  await guide.locator("summary").click();
  await expect(
    page.getByRole("contentinfo", { name: "Case Diary footer" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    ),
  ).toBe(true);
});

test("retired workspace links lead to the Advocate experience", async ({
  page,
}) => {
  await page.goto("/signin?type=personal");
  await expect(
    page.getByRole("heading", { name: "Open your Advocate workspace" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /sign in to common person/i }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Sign in to advocate demo" }).click();
  await saved(page);
  await page.getByRole("button", { name: "Account menu", exact: true }).click();
  await expect(
    page.getByRole("button", { name: /common person/i }),
  ).toHaveCount(0);
  await page.goto("/shared");
  await expect(page).toHaveURL(/\/cases$/);
  await expect(
    page.getByRole("heading", { name: "My cases", exact: true }),
  ).toBeVisible();
  await page.goto("/register?type=personal&plan=Family");
  await expect(
    page.getByRole("heading", { name: "Create your Advocate workspace" }),
  ).toBeVisible();
  await expect(
    page.getByRole("combobox", { name: /workspace type/i }),
  ).toHaveCount(0);
});
