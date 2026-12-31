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

/** Step 700 of the brands in src/design-system/primitives/brand.ts. */
const VIOLET_700 = "#452C96";
const GREEN_700 = "#005A36";
/** Step 300 of green, the primary colour of the dark theme. */
const GREEN_300 = "#72BA91";
/** Step 50 of the grey in the hue of green, the ground of a page. */
const GREEN_NEUTRAL_50 = "#F4F9F7";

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
  test(`the public page meets WCAG AA in the ${colorScheme} theme`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto("/");

    await expect(
      page.getByRole("heading", { name: "Public site" }),
    ).toBeVisible();
    await expectAccessible(page);
  });
}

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

test("the administrator chooses the colour of the installation", async ({
  page,
  browser,
}) => {
  await page.goto("/app/login");
  expect(await brandColor(page)).toBe(VIOLET_700);
  await logIn(page);
  await expect(
    page.getByRole("button", { name: /Profil und Einstellungen/ }),
  ).toBeVisible();
  await page.goto("/app/configuration/general");

  await page.getByText("Grün", { exact: true }).click();
  await page.getByRole("button", { name: "Speichern" }).first().click();
  // The open page takes the colour without being loaded again.
  await expect.poll(() => brandColor(page)).toBe(GREEN_700);
  await expect(page.locator("link#kcms-theme")).toHaveCount(1);

  // A browser that has never been here has it before the app starts.
  const visitor = await browser.newContext({ javaScriptEnabled: false });
  const visitorPage = await visitor.newPage();
  await visitorPage.goto(new URL("/app/login", page.url()).href);
  await expect(visitorPage.locator("html")).toHaveCSS(
    "--kcms-brand-700",
    GREEN_700,
  );
  // The public pages rendered by PHP have it too, light or dark.
  await visitorPage.goto(new URL("/", page.url()).href);
  const publicLink = visitorPage.getByRole("link", { name: "/app/" });
  await expect(publicLink).toHaveCSS("color", rgb(GREEN_700));
  await expect(visitorPage.locator("body")).toHaveCSS(
    "background-color",
    rgb(GREEN_NEUTRAL_50),
  );
  await visitorPage.emulateMedia({ colorScheme: "dark" });
  await expect(publicLink).toHaveCSS("color", rgb(GREEN_300));
  await visitor.close();

  await page.getByText("Violett", { exact: true }).click();
  await page.getByRole("button", { name: "Speichern" }).first().click();
  await expect.poll(() => brandColor(page)).toBe(VIOLET_700);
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

/** Names that file explorers probe; public/dav/.htaccess answers them. */
const PROBED_PATHS = [
  "files/._Convent.pdf",
  "files/%2E_Convent.pdf",
  "files/Protokolle/Sommer%20%C3%BC/._Haushalt.pdf",
  "files/.DS_Store",
  "files/.ds_store/",
  "files/.hidden",
  "files/.localized",
  "files/.Spotlight-V100",
  "files/.metadata_never_index",
  "files/.metadata_never_index_unless_rootfs",
  "files/.metadata_direct_scope_only",
  "files/.ql_disablecache",
  "files/.ql_disablethumbnails",
  "files/.Trash",
  "files/.Trashes/501",
  "files/.fseventsd",
  "files/.TemporaryItems",
  "files/.apdisk",
  "files/.VolumeIcon.icns",
  "files/Protokolle/desktop.ini",
  "files/Desktop%2Eini",
  "files/Thumbs.db",
  "files/ehthumbs.db",
  "files/autorun.inf",
];

/** Names of members' files, and paths of the contacts and calendars. */
const SERVED_PATHS = [
  "",
  "files/",
  "files/Protokolle/Convent.pdf",
  "files/Haushalt._alt.pdf",
  "files/a.DS_Store.pdf",
  "files/.DS_Store.pdf",
  "files/.htaccess-notes",
  "files/folder.jpg",
  "files/Mein%20desktop.ini",
  "books/members/._card.vcf",
  "books/.DS_Store",
  "calendars/desktop.ini",
];

test("Apache answers the names that file explorers probe", async ({
  request,
}) => {
  for (const method of ["PROPFIND", "GET", "HEAD", "PUT", "OPTIONS"]) {
    for (const [paths, answeredByKcms] of [
      [PROBED_PATHS, false],
      [SERVED_PATHS, true],
    ] as const) {
      for (const path of paths) {
        const response = await request.fetch(`/dav/${path}`, { method });
        const label = `${method} /dav/${path}`;

        // Only KCMS sends this header, so without it PHP was not asked.
        expect("x-correlation-id" in response.headers(), label).toBe(
          answeredByKcms,
        );
        if (!answeredByKcms) {
          expect(response.status(), label).toBe(404);
        }
      }
    }
  }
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

test("the administrator sends a Rundbrief to a new Verteiler", async ({
  page,
  request,
}) => {
  await page.goto("/app/login");
  await logIn(page);
  await expect(
    page.getByRole("button", { name: /Profil und Einstellungen/ }),
  ).toBeVisible();
  await page.goto("/app/manage/distribution-lists");

  await page.getByRole("button", { name: "Verteiler anlegen" }).first().click();
  await page.getByLabel("Name", { exact: true }).fill("Aktivenpost");
  await expectAccessible(page);
  await page.getByRole("button", { name: "Speichern" }).click();
  // Creating goes on to the rules, which must take clicks right away.
  const rules = page.getByRole("dialog", { name: "Regeln für Aktivenpost" });
  await rules.getByRole("combobox", { name: "Fux" }).selectOption("Immer");
  await rules.getByRole("button", { name: "Speichern" }).click();
  await expect(rules).toHaveCount(0);

  const record = page.getByRole("region", { name: "Aktivenpost" });
  await expect(record.getByText("1 Mitglied", { exact: true })).toBeVisible();
  await expect(
    record.getByRole("list", { name: "Mitglieder" }).getByRole("listitem"),
  ).toHaveText(/Bea Beispiel.*Status Fux/);

  await page.goto("/app/circulars");
  await page.getByLabel("Betreff").fill("Einladung zum Convent");
  await page.getByLabel("Nachricht").fill("Liebe Füxe, kommt vorbei.");
  await page.getByText("An einen Verteiler", { exact: true }).click();
  await page.getByText("Aktivenpost", { exact: true }).click();
  await expectAccessible(page);
  await page.getByRole("button", { name: "Rundbrief senden" }).click();
  await page.getByRole("button", { name: "An 1 Person senden" }).click();
  await expect(
    page.getByText("Rundbrief an 1 Person gesendet.").first(),
  ).toBeVisible();

  const search = await request.get(
    `${MAILPIT_API}/search?query=${encodeURIComponent('subject:"Einladung zum Convent"')}`,
  );
  const mails: { messages: { Bcc: { Address: string }[] }[] } =
    await search.json();
  expect(mails.messages).toHaveLength(1);
  expect(mails.messages[0]?.Bcc).toEqual([
    expect.objectContaining({
      Address: expect.stringMatching(/^bea-\d+@example\.org$/),
    }),
  ]);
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
 * The primary colour the page has taken from the style sheet of the
 * installation (ADR 034).
 */
function brandColor(page: Page): Promise<string> {
  return page.evaluate(() =>
    getComputedStyle(document.documentElement)
      .getPropertyValue("--kcms-brand-700")
      .trim(),
  );
}

/**
 * A colour in the form #RRGGBB as the browser reports computed colours.
 */
function rgb(color: string): string {
  const [red, green, blue] = [1, 3, 5].map((start) =>
    Number.parseInt(color.slice(start, start + 2), 16),
  );
  return `rgb(${red}, ${green}, ${blue})`;
}

test("the administrator publishes a page that visitors read", async ({
  page,
  browser,
}) => {
  await page.goto("/app/login");
  await logIn(page);
  await page.getByRole("link", { name: "Seiten" }).click();
  await expect(page).toHaveURL(/\/app\/pages$/);

  await page.getByRole("button", { name: "Seite anlegen" }).first().click();
  await page.getByLabel("Titel").fill("Unser Haus");
  await page.getByLabel("Adresse").fill("unser-haus");
  await page.getByRole("button", { name: "Anlegen", exact: true }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Unser Haus" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Baustein hinzufügen" }).click();
  await page.getByRole("menuitem", { name: "Text", exact: true }).click();
  await page.getByLabel("Überschrift").fill("Geschichte");
  await page.getByLabel("Text", { exact: true }).fill("Erbaut **1901**.");
  await page.getByText("Vereinsfarbe", { exact: true }).click();
  // The list tells the block by its text while it is typed.
  const block = page
    .getByRole("grid", { name: "Bausteine" })
    .getByRole("row", { name: /Geschichte/ });
  await expect(block).toBeVisible();
  await page.getByRole("button", { name: "Speichern" }).click();
  const publish = page.getByRole("button", { name: "Veröffentlichen" });
  await expect(publish).toBeEnabled();
  await expectAccessible(page);
  const done = page.getByRole("button", { name: "Fertig" });
  await done.click();
  await expect(done).toBeHidden();

  // On a phone the fields of a block lie over the page.
  const desktop = page.viewportSize();
  await page.setViewportSize({ width: 390, height: 844 });
  await block.getByRole("button", { name: "Bearbeiten" }).click();
  await expect(page.getByRole("dialog").getByLabel("Überschrift")).toHaveValue(
    "Geschichte",
  );
  await expectAccessible(page);
  await done.click();
  await page.setViewportSize(desktop ?? { width: 1280, height: 720 });

  // Saving alone shows visitors nothing.
  const visitor = await browser.newContext();
  const visitorPage = await visitor.newPage();
  const address = new URL("/unser-haus", page.url()).href;
  expect((await visitorPage.goto(address))?.status()).toBe(404);

  await publish.click();
  await expect(page.getByText("Veröffentlicht", { exact: true })).toBeVisible();

  expect((await visitorPage.goto(address))?.status()).toBe(200);
  await expect(
    visitorPage.getByRole("heading", { level: 1, name: "Unser Haus" }),
  ).toBeVisible();
  await expect(
    visitorPage.getByRole("heading", { level: 2, name: "Geschichte" }),
  ).toBeVisible();
  await expect(visitorPage.getByText("Erbaut 1901.")).toBeVisible();
  await expect(visitorPage.locator(".band-primary")).toHaveCount(1);
  await expectAccessible(visitorPage);

  // On a phone the menu opens from the bar at the top.
  await visitorPage.setViewportSize({ width: 390, height: 844 });
  const login = visitorPage.getByRole("link", { name: "Login" });
  await expect(login).toBeHidden();
  await visitorPage.locator("summary", { hasText: "Menü" }).click();
  await expect(login).toBeVisible();
  await expectAccessible(visitorPage);
  await login.click();
  await expect(visitorPage).toHaveURL(/\/app\/login$/);
  await visitor.close();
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
