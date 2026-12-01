import { expect, test } from "@playwright/test";

test("the public and document pages load under the deployment's browser policy", async ({
  page,
}) => {
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (event) => {
      document.documentElement.dataset.policyViolation =
        event.effectiveDirective;
    });
  });

  for (const [route, heading] of [
    ["/signin", "Open your Advocate workspace"],
    ["/documents", "Document library"],
  ]) {
    const response = await page.goto(route);
    expect(response?.status()).toBe(200);
    expect(await response?.headerValue("content-security-policy")).toContain(
      "frame-ancestors 'none'",
    );
    expect(await response?.headerValue("x-content-type-options")).toBe(
      "nosniff",
    );
    await expect(
      page.getByRole("heading", { name: heading, exact: true }),
    ).toBeVisible();
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    expect(
      await page.locator("html").getAttribute("data-policy-violation"),
    ).toBeNull();
  }
});
