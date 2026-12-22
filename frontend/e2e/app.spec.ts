import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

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

/**
 * The setup code file in the document root (ADR 025). The end-to-end
 * runner mounts public/ of the repository, which the PHP container writes
 * to, at the same place relative to this file, as on the host.
 */
const SETUP_CODE_FILE = new URL(
  "../../public/kcms-setup-code.php",
  import.meta.url,
);

/**
 * The database password the setup asks for; the end-to-end environment
 * passes the one of its database.
 */
const DATABASE_PASSWORD =
  process.env.E2E_DATABASE_PASSWORD ?? "local-kcms-password";

const ADMINISTRATOR = {
  email: "admin@example.org",
  displayName: "Anna Schmidt",
  password: "ein langes Passwort",
};

// The tests share one fresh installation and set it up in order.
test.describe.configure({ mode: "serial" });

test("the public page links to the application", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", { name: "Public site" }),
  ).toBeVisible();
  await expect(page).toHaveScreenshot("public-site.png", { fullPage: true });

  await page.getByRole("link", { name: "/app/" }).click();

  await expect(page).toHaveURL(/\/app\/setup$/);
  await expect(
    page.getByRole("heading", { name: "KCMS einrichten" }),
  ).toBeVisible();
  await expect(page).toHaveScreenshot("setup-code.png", { fullPage: true });
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`the setup meets WCAG AA in the ${colorScheme} theme`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto("/app/login");

    await expect(page).toHaveURL(/\/app\/setup$/);
    await expect(
      page.getByRole("heading", { name: "KCMS einrichten" }),
    ).toBeVisible();
    await expectAccessible(page);
  });
}

test("the setup creates the administrator, who logs in", async ({ page }) => {
  await page.goto("/app/");
  await expect(page).toHaveURL(/\/app\/setup$/);

  // The forms are sent with Enter, as many people do.
  await page.getByLabel("Einrichtungscode").fill(await setupCode());
  await page.getByLabel("Einrichtungscode").press("Enter");

  await expect(
    page.getByRole("heading", { name: "Datenbank verbinden" }),
  ).toBeVisible();
  await expect(page.getByLabel("Server")).toHaveValue("database");
  await expectAccessible(page);
  await page.getByLabel("Passwort").fill(DATABASE_PASSWORD);
  await page.getByLabel("Passwort").press("Enter");

  await expect(
    page.getByRole("heading", { name: "Datenbank einrichten" }),
  ).toBeVisible();
  await expectAccessible(page);
  await page.getByRole("button", { name: "Tabellen anlegen" }).click();

  await expect(
    page.getByRole("heading", { name: "Administrator anlegen" }),
  ).toBeVisible();
  await expectAccessible(page);
  await page.getByLabel("E-Mail-Adresse").fill(ADMINISTRATOR.email);
  await page
    .getByLabel("Name", { exact: true })
    .fill(ADMINISTRATOR.displayName);
  await page
    .getByLabel("Passwort", { exact: true })
    .fill(ADMINISTRATOR.password);
  await page.getByLabel("Passwort wiederholen").fill(ADMINISTRATOR.password);
  await page.getByLabel("Passwort wiederholen").press("Enter");

  await expect(
    page.getByRole("heading", { name: "KCMS ist eingerichtet" }),
  ).toBeVisible();
  await expectAccessible(page);
  await page.getByRole("button", { name: "Zur Anmeldung" }).click();

  await expect(page).toHaveURL(/\/app\/login$/);
  await logIn(page);

  await expect(page).toHaveURL(/\/app\/$/);
  await expect(
    page.getByRole("heading", {
      name: `Willkommen, ${ADMINISTRATOR.displayName}`,
    }),
  ).toBeVisible();
  await expectAccessible(page);

  await page.getByRole("button", { name: /Profil und Einstellungen/ }).click();
  await page.getByRole("menuitem", { name: "Abmelden" }).click();
  await expect(page).toHaveURL(/\/app\/login$/);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`the login and the shell meet WCAG AA in the ${colorScheme} theme`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto("/app/setup");

    // The setup is finished, so its address leads to the login.
    await expect(page).toHaveURL(/\/app\/login$/);
    await expect(page.getByRole("heading", { name: "Anmelden" })).toBeVisible();
    await expectAccessible(page);

    await logIn(page);
    await expect(
      page.getByRole("button", { name: /Profil und Einstellungen/ }),
    ).toBeVisible();
    await expectAccessible(page);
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

/**
 * The code of the setup code file, which the first status request of the
 * setup writes. An administrator reads it through FTP.
 */
async function setupCode(): Promise<string> {
  const source = await readFile(SETUP_CODE_FILE, "utf8");
  const code = /^return '([A-Z0-9-]+)';$/m.exec(source)?.[1];
  if (code === undefined) {
    throw new Error(`${SETUP_CODE_FILE.pathname} holds no setup code.`);
  }
  return code;
}

async function logIn(page: Page): Promise<void> {
  await page.getByLabel("E-Mail-Adresse").fill(ADMINISTRATOR.email);
  await page.getByLabel("Passwort").fill(ADMINISTRATOR.password);
  await page.getByLabel("Passwort").press("Enter");
}

async function expectAccessible(page: Page): Promise<void> {
  // A focused React Aria button announces that it is pending by a
  // reference to its label. When the step ends, the button is gone, but
  // the announcement stays for seven seconds and refers to nothing, which
  // axe reports. Check again until the page has settled. Forms sent with
  // Enter leave the focus in the field and announce nothing.
  await expect(async () => {
    const results = await new AxeBuilder({ page })
      .withTags(WCAG_AA_TAGS)
      .analyze();

    expect(results.violations).toEqual([]);
  }).toPass({ timeout: 15_000 });
}
