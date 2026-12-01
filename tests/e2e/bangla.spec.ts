import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import bnAuth from "../../src/i18n/locales/bn/auth.json" with { type: "json" };
import bnBilling from "../../src/i18n/locales/bn/billing.json" with { type: "json" };
import bnCases from "../../src/i18n/locales/bn/cases.json" with { type: "json" };
import bnCommon from "../../src/i18n/locales/bn/common.json" with { type: "json" };
import bnGuides from "../../src/i18n/locales/bn/guides.json" with { type: "json" };

type Language = "en" | "bn";

function fieldWithLabelPrefix(page: Page, label: string) {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return page.getByLabel(new RegExp(`^${escaped}`));
}

function languageSelect(page: Page) {
  return page.getByRole("combobox", {
    name: /^(Language|ভাষা)$/,
  });
}

async function chooseLanguage(page: Page, language: Language) {
  await languageSelect(page).selectOption(language);
  await expect(page.locator("html")).toHaveAttribute("lang", language);
  await expect(languageSelect(page)).toHaveValue(language);
  // Saving the explicit preference finishes before navigation or reload.
  await expect(languageSelect(page)).toBeEnabled();
}

async function savedInBangla(page: Page) {
  await expect(page.getByRole("banner").getByRole("status")).toHaveText(
    bnCommon["Saved on this device"],
  );
}

async function openCasesInBangla(page: Page) {
  const opener = page.getByRole("button", {
    name: bnCommon["Open navigation"],
    exact: true,
  });
  if (await opener.isVisible()) await opener.click();
  await page
    .getByRole("complementary", { name: bnCommon["Main navigation"] })
    .getByRole("link", {
      name: new RegExp(`^${bnCommon["My Cases"]}(?:\\s+[0-9০-৯]+)?$`),
    })
    .click();
  await expect(page).toHaveURL(/\/cases$/);
}

async function fitsViewport(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      ),
    )
    .toBeLessThanOrEqual(1);
}

test("Bangla navigation preserves a case draft across language changes and saves the original record", async ({
  page,
}, testInfo) => {
  await page.goto("/signin");
  await expect(
    page.getByRole("heading", { name: "Open your Advocate workspace" }),
  ).toBeVisible();
  await chooseLanguage(page, "bn");
  await expect(
    page.getByRole("heading", {
      name: bnAuth["Open your Advocate workspace"],
    }),
  ).toBeVisible();
  await page
    .getByRole("button", {
      name: bnAuth["Sign in to {{role}} demo"].replace(
        "{{role}}",
        bnAuth.Advocate,
      ),
      exact: true,
    })
    .click();
  await savedInBangla(page);
  await expect(page.locator(".toast")).toContainText(
    bnCommon["Chamber demo workspace opened."],
  );
  await openCasesInBangla(page);
  await expect(
    page.getByRole("link", { name: bnCases["Add new case"], exact: true }),
  ).toBeVisible();
  if (testInfo.project.name === "mobile-chromium") {
    const brand = await page.locator(".mobile-brand").boundingBox();
    const controls = await page.locator(".topbar-right").boundingBox();
    expect(brand).not.toBeNull();
    expect(controls).not.toBeNull();
    // The translated brand and header controls must not cover one another.
    expect(
      brand!.x + brand!.width <= controls!.x + 1 ||
        brand!.y + brand!.height <= controls!.y + 1,
    ).toBe(true);
  }
  await page.screenshot({ path: testInfo.outputPath("bangla-cases.png") });
  await page
    .getByRole("link", { name: bnCases["Add new case"], exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: bnCases["Add a new case"] }),
  ).toBeVisible();

  const number = "BN-E2E 903/2030";
  const party = "মোছা. রওশন আরা বেগম";
  const opposite = "ডেমো প্রতিপক্ষ লিমিটেড";
  const court = "জেলা ও দায়রা জজ আদালত, ঢাকা";
  const notes = "বাংলা নোট — নথির বানান অপরিবর্তিত থাকবে।";
  await page.getByLabel(bnCases["Case number *"], { exact: true }).fill(number);
  await page.getByLabel(bnCases["Court *"], { exact: true }).fill(court);
  await fieldWithLabelPrefix(page, bnCases["Party name *"]).fill(party);
  await fieldWithLabelPrefix(page, bnCases["Opposite party name *"]).fill(
    opposite,
  );
  await page
    .getByRole("textbox", { name: bnCases["Private case notes"], exact: true })
    .fill(notes);
  const banglaStatus = page.getByRole("combobox", {
    name: bnCases.Status,
    exact: true,
  });
  await banglaStatus.selectOption("Active");
  await expect(banglaStatus).toHaveValue("Active");
  await expect(banglaStatus.locator("option:checked")).toHaveText(
    bnCases.Active,
  );

  await chooseLanguage(page, "en");
  await expect(
    page.getByRole("heading", { name: "Add a new case" }),
  ).toBeVisible();
  await expect(page.getByLabel("Case number *", { exact: true })).toHaveValue(
    number,
  );
  await expect(page.getByLabel("Court *", { exact: true })).toHaveValue(court);
  await expect(fieldWithLabelPrefix(page, "Party name *")).toHaveValue(party);
  await expect(fieldWithLabelPrefix(page, "Opposite party name *")).toHaveValue(
    opposite,
  );
  await expect(
    page.getByRole("textbox", { name: "Private case notes", exact: true }),
  ).toHaveValue(notes);
  const englishStatus = page.getByRole("combobox", {
    name: "Status",
    exact: true,
  });
  await expect(englishStatus).toHaveValue("Active");
  await expect(englishStatus.locator("option:checked")).toHaveText("Active");

  await chooseLanguage(page, "bn");
  await expect(fieldWithLabelPrefix(page, bnCases["Party name *"])).toHaveValue(
    party,
  );
  await expect(
    fieldWithLabelPrefix(page, bnCases["Opposite party name *"]),
  ).toHaveValue(opposite);
  await expect(
    page.getByRole("textbox", {
      name: bnCases["Private case notes"],
      exact: true,
    }),
  ).toHaveValue(notes);
  await expect(banglaStatus).toHaveValue("Active");
  await expect(banglaStatus.locator("option:checked")).toHaveText(
    bnCases.Active,
  );
  await fitsViewport(page);
  await page
    .getByRole("button", { name: bnCases["Create case"], exact: true })
    .click();

  const title = bnCases["{{party}} vs. {{opposite}}"]
    .replace("{{party}}", party)
    .replace("{{opposite}}", opposite);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  await savedInBangla(page);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "bn");
  await expect(languageSelect(page)).toHaveValue("bn");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  await savedInBangla(page);
  await page
    .getByRole("link", { name: bnCases["Edit case"], exact: true })
    .click();
  await expect(
    page.getByLabel(bnCases["Case number *"], { exact: true }),
  ).toHaveValue(number);
  await expect(
    page.getByLabel(bnCases["Court *"], { exact: true }),
  ).toHaveValue(court);
  await expect(fieldWithLabelPrefix(page, bnCases["Party name *"])).toHaveValue(
    party,
  );
  await expect(
    fieldWithLabelPrefix(page, bnCases["Opposite party name *"]),
  ).toHaveValue(opposite);
  await expect(
    page.getByRole("textbox", {
      name: bnCases["Private case notes"],
      exact: true,
    }),
  ).toHaveValue(notes);
  await expect(banglaStatus).toHaveValue("Active");
});

test("Bangla Advocate pricing, guidance and registration fit the viewport", async ({
  page,
}, testInfo) => {
  await page.goto("/pricing");
  await chooseLanguage(page, "bn");
  await expect(
    page.getByRole("heading", { name: bnBilling["Room for what’s next."] }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Plus", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".plan-price").first()).toContainText(/[০-৯]/);
  await expect(page.locator(".plan-price").first()).toContainText("৳");
  await page.screenshot({
    path: testInfo.outputPath("bangla-pricing.png"),
    fullPage: true,
  });

  const guide = page.locator("details.section-guide");
  await expect(guide).not.toHaveAttribute("open");
  await guide.locator("summary").click();
  await expect(guide).toHaveAttribute("open", "");
  await expect(
    guide.getByRole("heading", { name: bnGuides["What this section is for"] }),
  ).toBeVisible();
  await expect(guide).toContainText(
    bnGuides[
      "The public Pricing page presents the plan options for advocates and chambers. It helps you compare monthly costs and capacity before exploring the registration preview or entering an Advocate demo workspace."
    ],
  );
  await expect(guide).toContainText(
    bnGuides[
      "Client case-update notifications are planned for every plan and do not require staff seats. Only the respective client should receive an advocate or junior’s update. Delivery, checkout and authentication are not connected in this demo."
    ],
  );
  const footer = page.getByRole("contentinfo", {
    name: bnCommon["Case Diary footer"],
  });
  await expect(footer).toBeVisible();
  await expect(footer).toContainText(
    bnCommon[
      "A little more order for your cases, your people and everything that comes next."
    ],
  );
  await expect(
    footer.getByRole("link", { name: bnCommon["Privacy notice"], exact: true }),
  ).toBeVisible();
  await fitsViewport(page);

  await expect(
    page.getByRole("heading", { name: "Family", exact: true }),
  ).toHaveCount(0);
  await guide.locator("summary").click();
  await expect(guide).not.toHaveAttribute("open");
  await fitsViewport(page);
  await page
    .getByRole("button", { name: bnBilling["Start free"], exact: true })
    .click();
  await expect(page).toHaveURL(/\/register\?plan=Free/);
  await expect(
    page.getByRole("heading", {
      name: bnAuth["Create your Advocate workspace"],
    }),
  ).toBeVisible();
  await expect(languageSelect(page)).toHaveValue("bn");
  await expect(page.locator('select[name="account"]')).toHaveCount(0);
  await expect(footer).toHaveCount(0);
  await fitsViewport(page);
  await page.goto("/signin");
  await expect(
    page.getByRole("heading", { name: bnAuth["Open your Advocate workspace"] }),
  ).toBeVisible();
  await expect(footer).toHaveCount(0);
  await fitsViewport(page);
});

test.describe("Bangla browser preference", () => {
  // Every test receives an isolated context with no saved application preference.
  test.use({ locale: "bn-BD" });

  test("defaults to Bangla and persists an explicit English choice over the browser language", async ({
    page,
  }) => {
    await page.goto("/signin");
    await expect(page.locator("html")).toHaveAttribute("lang", "bn");
    await expect(languageSelect(page)).toHaveValue("bn");
    await expect(
      page.getByRole("heading", {
        name: bnAuth["Open your Advocate workspace"],
      }),
    ).toBeVisible();

    await chooseLanguage(page, "en");
    await expect(
      page.getByRole("heading", { name: "Open your Advocate workspace" }),
    ).toBeVisible();
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(languageSelect(page)).toHaveValue("en");
    await expect(
      page.getByRole("heading", { name: "Open your Advocate workspace" }),
    ).toBeVisible();
    await page.goto("/pricing");
    await expect(
      page.getByRole("heading", { name: "Room for what’s next." }),
    ).toBeVisible();
    await expect(languageSelect(page)).toHaveValue("en");
  });
});
