import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import {
  type APIRequestContext,
  expect,
  type Page,
  test,
} from "@playwright/test";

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

/**
 * Mailpit catches the mail of the end-to-end environment (ADR 031); its
 * API is reachable inside the compose network.
 */
const MAILPIT_API = process.env.E2E_MAILPIT_API ?? "http://mailpit:8025/api/v1";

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
    page.getByRole("heading", { name: "Nächste Termine" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: `${ADMINISTRATOR.displayName} Profil und Einstellungen`,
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

test("an accepted request activates its account through the mailed link", async ({
  page,
  browser,
  request,
}) => {
  const applicant = {
    email: `bea-${Date.now()}@example.org`,
    firstName: "Bea",
    lastName: "Beispiel",
    password: "noch ein langes Passwort",
  };

  // Links in mails need the main address (ADR 030).
  await page.goto("/app/login");
  await logIn(page);
  await expect(
    page.getByRole("button", { name: /Profil und Einstellungen/ }),
  ).toBeVisible();
  await page.goto("/app/configuration/general");
  await page.getByLabel("Hauptadresse").fill(new URL(page.url()).origin);
  await page.getByRole("button", { name: "Speichern" }).first().click();
  await expect(
    page.getByText("Die allgemeinen Angaben sind gespeichert."),
  ).toBeVisible();

  const submitted = await request.post("/api/v1/registration.submit", {
    headers: { origin: new URL(page.url()).origin },
    data: {
      email: applicant.email,
      firstName: applicant.firstName,
      lastName: applicant.lastName,
      birthday: "2004-05-06",
      website: "",
    },
  });
  expect(submitted.ok()).toBe(true);
  // A new member needs a status, and a fresh installation has none.
  const status = await page.request.post("/api/v1/members.statuses.save", {
    headers: { origin: new URL(page.url()).origin },
    data: { id: null, displayName: "Fux" },
  });
  expect(status.ok()).toBe(true);

  await page.goto("/app/manage/registrations");
  await page
    .getByRole("button", { name: new RegExp(applicant.firstName) })
    .click();
  await page.getByRole("button", { name: "Entscheiden" }).click();
  await expect(page.getByText(/^Es wird keine E-Mail verschickt/)).toHaveCount(
    0,
  );
  await page.getByLabel("Ab dem (JJJJ-MM-TT)").fill("2026-10-01");
  await page.getByRole("button", { name: "Bestätigen" }).click();
  // The shell has a status region of its own, empty while nothing waits.
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "Konto angelegt. Aktivierungs-E-Mail gesendet" }),
  ).toBeVisible();

  const link = await activationLink(request, applicant.email);
  const applicantContext = await browser.newContext();
  const applicantPage = await applicantContext.newPage();
  await applicantPage.goto(link);
  await expect(
    applicantPage.getByRole("heading", {
      name: "Willkommen – lege dein Passwort fest",
    }),
  ).toBeVisible();
  await expectAccessible(applicantPage);
  await applicantPage.getByLabel("Neues Passwort").fill(applicant.password);
  await applicantPage
    .getByRole("button", { name: "Passwort festlegen" })
    .click();

  await expect(applicantPage).toHaveURL(/\/app\/$/);
  await expect(
    applicantPage.getByRole("heading", { name: "Nächste Termine" }),
  ).toBeVisible();
  await expect(
    applicantPage.getByRole("button", {
      name: `${applicant.firstName} ${applicant.lastName} Profil und Einstellungen`,
    }),
  ).toBeVisible();
  await applicantContext.close();
});

test("the administrator shares a PDF in the Dateiablage", async ({ page }) => {
  await page.goto("/app/login");
  await logIn(page);
  await page.getByRole("link", { name: "Dateiablage" }).click();
  await expect(page).toHaveURL(/\/app\/dateiablage$/);

  await page.getByRole("button", { name: "Neue Ablage" }).first().click();
  await page.getByLabel("Name", { exact: true }).fill("Vorstand");
  await page.getByRole("button", { name: "Anlegen" }).click();
  await page.getByRole("row").filter({ hasText: "Vorstand" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Vorstand" }),
  ).toBeVisible();

  // The upload button is the file input itself.
  await page.getByRole("button", { name: "Hochladen" }).setInputFiles({
    name: "Convent.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF\n"),
  });
  await expect(
    page.getByRole("row").filter({ hasText: "Convent.pdf" }),
  ).toBeVisible();
  await expectAccessible(page);

  // Headless Chromium has no PDF viewer and downloads the file instead of
  // navigating the new tab, so the response is read from the context.
  const delivered = page
    .context()
    .waitForEvent("response", (candidate) =>
      /\/content\/files\/[0-9a-f-]{36}\/Convent\.pdf$/.test(candidate.url()),
    );
  const popup = page.waitForEvent("popup");
  await page.getByRole("button", { name: "Aktionen für Convent.pdf" }).click();
  await page.getByRole("menuitem", { name: "Im Browser öffnen" }).click();
  const response = await delivered;
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toBe("application/pdf");
  expect(response.headers()["content-disposition"]).toMatch(/^inline/);
  await (await popup).close();

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Aktionen für Convent.pdf" }).click();
  await page.getByRole("menuitem", { name: "Herunterladen" }).click();
  expect((await download).suggestedFilename()).toBe("Convent.pdf");
});

test("the global search opens a member, explaining a mistyped query", async ({
  page,
}) => {
  await page.goto("/app/login");
  await logIn(page);
  await expect(
    page.getByRole("button", { name: /Profil und Einstellungen/ }),
  ).toBeVisible();

  // ⌘K on a Mac, Ctrl+K elsewhere opens the global search from anywhere.
  await page.keyboard.press("ControlOrMeta+K");
  const search = page.getByRole("dialog", { name: "Suche" });
  await expect(search.getByRole("combobox", { name: "Suche" })).toBeFocused();
  await expect(
    search.getByRole("button", { name: "typ:mitglied" }),
  ).toBeVisible();
  await page.keyboard.type("Beispiel");
  // The best result comes first and is chosen at once.
  const best = search.getByRole("option").first();
  await expect(best).toContainText("Bea Beispiel");
  await expect(best).toHaveAttribute("aria-selected", "true");
  await expectAccessible(page);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/app\/(manage\/members|profile)\/[^/?]+$/);

  await expect(
    page.getByRole("heading", { name: "Bea Beispiel" }),
  ).toBeVisible();

  // A mistyped type is explained with its fix instead of results.
  await page.keyboard.press("ControlOrMeta+K");
  await expect(search.getByRole("combobox", { name: "Suche" })).toBeFocused();
  await page.keyboard.type("Convent typ:dattei");
  await expect(search.getByText(/„dattei“ ist keine Art/)).toBeVisible();
  await expect(search.getByText("Meinten Sie „typ:datei“?")).toBeVisible();
  await search.getByRole("button", { name: "Korrigieren" }).click();
  await expect(
    search.getByRole("option").filter({ hasText: "Convent.pdf" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(search).toHaveCount(0);

  // A view's link to the global search opens it with the query.
  await page.goto("/app/?suche=Beispiel");
  await expect(
    search.getByRole("option").filter({ hasText: "Bea Beispiel" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/app\/$/);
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

/**
 * The activation link of the newest mail to the address, read through
 * Mailpit's API. The mail may still be on its way.
 */
async function activationLink(
  request: APIRequestContext,
  address: string,
): Promise<string> {
  let id: string | undefined;
  await expect(async () => {
    const search = await request.get(
      `${MAILPIT_API}/search?query=${encodeURIComponent(`to:${address}`)}`,
    );
    const body: { messages: { ID: string }[] } = await search.json();
    id = body.messages[0]?.ID;
    expect(id).toBeDefined();
  }).toPass({ timeout: 15_000 });
  const message = await request.get(`${MAILPIT_API}/message/${id}`);
  const { Text: text }: { Text: string } = await message.json();
  const link = /https?:\/\/\S+\/app\/password#[A-Za-z0-9_-]{43}/.exec(
    text,
  )?.[0];
  if (link === undefined) {
    throw new Error(`The mail to ${address} holds no activation link.`);
  }
  return link;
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
