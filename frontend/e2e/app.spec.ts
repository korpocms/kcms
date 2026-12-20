import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

/**
 * The axe rules of WCAG 2.0, 2.1, and 2.2 at levels A and AA (ARCH-27).
 */
const WCAG_AA_TAGS = [
  "wcag2a",
  "wcag2aa",
  "wcag21a",
  "wcag21aa",
  "wcag22a",
  "wcag22aa",
];

test("the public page links to the application", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", { name: "Public site" }),
  ).toBeVisible();
  await expect(page).toHaveScreenshot("public-site.png", { fullPage: true });

  await page.getByRole("link", { name: "/app/" }).click();

  await expect(page).toHaveURL(/\/app\/$/);
  await expect(
    page.getByRole("heading", { name: "Entwicklungsumgebung" }),
  ).toBeVisible();
  await expect(page.getByText("React läuft.")).toBeVisible();
  await expect(page).toHaveScreenshot("development-setup.png", {
    fullPage: true,
  });
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`the application meets WCAG AA in the ${colorScheme} theme`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto("/app/");
    await expect(
      page.getByRole("heading", { name: "Entwicklungsumgebung" }),
    ).toBeVisible();

    const results = await new AxeBuilder({ page })
      .withTags(WCAG_AA_TAGS)
      .analyze();

    expect(results.violations).toEqual([]);
  });
}

test("the health API reports the connected database", async ({ request }) => {
  const response = await request.get("/api/health");

  expect(response.ok()).toBe(true);
  await expect(response).toBeOK();
  expect(await response.json()).toEqual({
    status: "ok",
    database: "connected",
  });
});
