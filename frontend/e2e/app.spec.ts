import { expect, test } from "@playwright/test";

test("the public page links to the healthy application", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", { name: "Public site" }),
  ).toBeVisible();
  await expect(page).toHaveScreenshot("public-site.png", { fullPage: true });

  await page.getByRole("link", { name: "/app/" }).click();

  await expect(page).toHaveURL(/\/app\/$/);
  await expect(
    page.getByRole("heading", { name: "Development setup" }),
  ).toBeVisible();
  await expect(page.getByRole("status")).toHaveText(
    "PHP API: ok · Database: connected",
  );
  await expect(page).toHaveScreenshot("development-setup.png", {
    fullPage: true,
  });
});

test("the health API reports the connected database", async ({ request }) => {
  const response = await request.get("/api/health");

  expect(response.ok()).toBe(true);
  await expect(response).toBeOK();
  expect(await response.json()).toEqual({
    status: "ok",
    database: "connected",
  });
});
