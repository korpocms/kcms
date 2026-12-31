import { expect, fn, screen, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type DeviceEntry,
  type DevicesState,
  DevicesView,
} from "./devices-view";

const PASSWORD = "0123-4567-89ab-cdef-ghjk-mnpq";
const DAVX5_LINK = `davx5://anna%40verbindung.example:${PASSWORD}@verbindung.example/dav/`;
const FILES_ADDRESS = "https://verbindung.example/dav/files/";

const iphone: DeviceEntry = {
  id: "d-1",
  name: "Annas iPhone",
  createdAt: new Date("2026-12-24T09:12:00Z"),
  lastUse: { kind: "never" },
};
const laptop: DeviceEntry = {
  id: "d-2",
  name: "Laptop zu Hause",
  createdAt: new Date("2026-11-03T18:30:00Z"),
  lastUse: { kind: "used", at: new Date("2026-12-23T20:05:00Z") },
};

const some: DevicesState = {
  list: {
    kind: "loaded",
    devices: [iphone, laptop],
    isLimitReached: false,
  },
  dialog: { kind: "closed" },
  busy: "enabled",
  toast: { kind: "none" },
};

const naming: DevicesState["dialog"] = {
  kind: "naming",
  name: "",
  problem: "none",
};

const meta = preview.meta({
  title: "Features/Access/Devices",
  component: DevicesView,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: some,
    syncsContacts: true,
    mountsFiles: false,
    onAdd: fn(),
    onNameChange: fn(),
    onCreate: fn(),
    onRevoke: fn(),
    onRevokeConfirm: fn(),
    onClose: fn(),
  },
});

export const SomeDevices = meta.story({
  play: async ({ args, canvas }) => {
    await expect(canvas.getAllByText(/Noch nicht verwendet/)).toHaveLength(2);
    await expect(
      canvas.getAllByText(/Zuletzt verwendet am 23. Dezember 2026/),
    ).toHaveLength(2);
    const [first] = canvas.getAllByRole("button", { name: "Entfernen" });
    await userEvent.click(first);
    await expect(args.onRevoke).toHaveBeenCalledWith("d-1");
    const [add] = canvas.getAllByRole("button", { name: "Gerät hinzufügen" });
    await userEvent.click(add);
    await expect(args.onAdd).toHaveBeenCalledTimes(1);
  },
});

export const Empty = meta.story({
  args: {
    state: {
      ...some,
      list: { kind: "loaded", devices: [], isLimitReached: false },
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Noch kein Gerät.")).toHaveLength(2);
  },
});

/** At the limit, a notice takes the place of the button. */
export const LimitReached = meta.story({
  args: {
    state: {
      ...some,
      list: {
        kind: "loaded",
        devices: many(10),
        isLimitReached: true,
      },
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText(/Du hast schon 10 Geräte/)).toHaveLength(
      2,
    );
    await expect(
      canvas.queryAllByRole("button", { name: "Gerät hinzufügen" }),
    ).toHaveLength(0);
  },
});

export const Loading = meta.story({
  args: { state: { ...some, list: { kind: "loading" } } },
});

export const Failed = meta.story({
  args: { state: { ...some, list: { kind: "failed" } } },
});

export const Naming = meta.story({
  args: { state: { ...some, dialog: naming } },
  play: async ({ args }) => {
    const dialog = within(lastDialog());
    await userEvent.type(dialog.getByRole("textbox", { name: /Name/ }), "i");
    await expect(args.onNameChange).toHaveBeenCalledWith("i");
    await userEvent.click(dialog.getByRole("button", { name: "Hinzufügen" }));
    await expect(args.onCreate).toHaveBeenCalledTimes(1);
  },
});

/** The password also opens the Dateiablage. */
export const NamingWithFiles = meta.story({
  parameters: { overlay: true },
  args: { state: { ...some, dialog: naming }, mountsFiles: true },
  play: async () => {
    const dialog = within(lastDialog());
    await expect(
      dialog.getByText(/nur für den Abgleich und die Dateiablage/),
    ).toBeVisible();
  },
});

export const NameMissing = meta.story({
  args: { state: { ...some, dialog: { ...naming, problem: "missing" } } },
});

export const NameTooLong = meta.story({
  args: {
    state: {
      ...some,
      dialog: { ...naming, name: "a".repeat(101), problem: "invalid" },
    },
  },
});

export const TooManyDevices = meta.story({
  args: {
    state: {
      ...some,
      dialog: { ...naming, name: "Tablet", problem: "too-many-devices" },
    },
  },
});

export const CreationFailed = meta.story({
  args: {
    state: {
      ...some,
      dialog: { ...naming, name: "Tablet", problem: "failed" },
    },
  },
});

export const Creating = meta.story({
  args: {
    state: { ...some, dialog: { ...naming, name: "Tablet" }, busy: "pending" },
  },
});

const created: DevicesState = {
  ...some,
  list: { kind: "loaded", devices: many(9), isLimitReached: false },
  dialog: {
    kind: "created",
    name: "Annas iPhone",
    host: "verbindung.example",
    username: "anna@verbindung.example",
    password: PASSWORD,
    davx5Link: DAVX5_LINK,
    filesAddress: FILES_ADDRESS,
  },
};

/**
 * The one time the login shows, with the QR code and link for DAVx⁵. The
 * long list gives the dialog, which is as tall as its page, some room.
 */
export const Created = meta.story({
  args: { state: created },
  play: async ({ args }) => {
    const writeText = fn(async (_text: string) => undefined);
    Object.defineProperty(navigator.clipboard, "writeText", {
      value: writeText,
      configurable: true,
    });
    const dialog = within(lastDialog());
    for (const button of dialog.getAllByRole("button", { name: /kopieren$/ })) {
      await userEvent.click(button);
    }
    await expect(writeText.mock.calls.map(([text]) => text)).toEqual([
      "verbindung.example",
      "anna@verbindung.example",
      PASSWORD,
    ]);
    await expect(dialog.getByText(PASSWORD)).toBeInTheDocument();
    await expect(dialog.getAllByText(/CardDAV-Account/)).toHaveLength(2);
    await expect(dialog.getAllByText(/CalDAV-Account/)).toHaveLength(2);
    await expect(dialog.getByText(/zwei getrennte Accounts/)).toBeVisible();
    const code = dialog.getByRole("img", {
      name: "QR-Code zum Einrichten von DAVx⁵",
    });
    await expect(code.clientHeight).toBe(code.clientWidth);
    await expect(code.outerHTML).not.toContain(PASSWORD);
    await expect(
      dialog.getByRole("link", { name: "In DAVx⁵ öffnen" }),
    ).toHaveAttribute("href", DAVX5_LINK);
    await expect(dialog.queryAllByText(/Laufwerk|Dateiablage/)).toHaveLength(0);
    await userEvent.click(dialog.getByRole("button", { name: "Fertig" }));
    await expect(args.onClose).toHaveBeenCalledTimes(1);
  },
});

/** Without the right to sync contacts, only the calendar is set up. */
export const CreatedCalendarOnly = meta.story({
  args: { state: created, syncsContacts: false },
  play: async () => {
    const dialog = within(lastDialog());
    await expect(dialog.getAllByText(/CalDAV-Account/)).toHaveLength(2);
    await expect(
      dialog.getByRole("link", { name: "In DAVx⁵ öffnen" }),
    ).toHaveAttribute("href", DAVX5_LINK);
    await expect(dialog.queryAllByText(/CardDAV|Kontakte/)).toHaveLength(0);
  },
});

/** With the right to open the Dateiablage, its setup follows the sync. */
export const CreatedWithFiles = meta.story({
  args: { state: created, mountsFiles: true },
  play: async () => {
    const writeText = fn(async (_text: string) => undefined);
    Object.defineProperty(navigator.clipboard, "writeText", {
      value: writeText,
      configurable: true,
    });
    const dialog = within(lastDialog());
    await expect(
      dialog
        .getAllByRole("heading", { level: 3 })
        .map((heading) => heading.textContent),
    ).toEqual(["Kontakte und Kalender", "Dateiablage als Laufwerk"]);
    await userEvent.click(
      dialog.getByRole("button", { name: "Adresse kopieren" }),
    );
    await expect(writeText).toHaveBeenCalledWith(FILES_ADDRESS);
    await expect(dialog.getByText(FILES_ADDRESS)).toBeInTheDocument();
    await expect(dialog.getByText(/schreibgeschützt/)).toBeInTheDocument();
    await expect(dialog.getByText(/Mit Server verbinden/)).toBeInTheDocument();
    await expect(dialog.getByText(/etwa 50 MB/)).toBeInTheDocument();
    await expect(dialog.getByText(/WebDAV-Mounts/)).toBeInTheDocument();
  },
});

/** The drive without the right to sync contacts. */
export const CreatedCalendarAndFiles = meta.story({
  args: { state: created, syncsContacts: false, mountsFiles: true },
  play: async () => {
    const dialog = within(lastDialog());
    await expect(
      dialog
        .getAllByRole("heading", { level: 3 })
        .map((heading) => heading.textContent),
    ).toEqual(["Kalender", "Dateiablage als Laufwerk"]);
    await expect(dialog.getByText(FILES_ADDRESS)).toBeInTheDocument();
    await expect(dialog.queryAllByText(/CardDAV|Kontakte/)).toHaveLength(0);
  },
});

export const Revoking = meta.story({
  args: {
    state: {
      ...some,
      dialog: { kind: "revoking", name: "Laptop zu Hause", notice: "none" },
    },
  },
  play: async ({ args }) => {
    const dialog = within(lastDialog());
    await expect(
      dialog.getByText(/Die Kontakte und Termine verschwinden/),
    ).toBeVisible();
    await expect(dialog.queryAllByText(/Dateiablage/)).toHaveLength(0);
    await userEvent.click(dialog.getByRole("button", { name: "Entfernen" }));
    await expect(args.onRevokeConfirm).toHaveBeenCalledTimes(1);
  },
});

export const RevokingCalendarOnly = meta.story({
  args: {
    syncsContacts: false,
    state: {
      ...some,
      dialog: { kind: "revoking", name: "Laptop zu Hause", notice: "none" },
    },
  },
  play: async () => {
    const dialog = within(lastDialog());
    await expect(dialog.getByText(/Die Termine verschwinden/)).toBeVisible();
    await expect(dialog.queryAllByText(/Kontakte/)).toHaveLength(0);
  },
});

export const RevokingWithFiles = meta.story({
  args: {
    mountsFiles: true,
    state: {
      ...some,
      dialog: { kind: "revoking", name: "Laptop zu Hause", notice: "none" },
    },
  },
  play: async () => {
    const dialog = within(lastDialog());
    await expect(
      dialog.getByText(
        /Die Kontakte und Termine verschwinden.*Auch die Dateiablage/,
      ),
    ).toBeVisible();
  },
});

export const RevokingCalendarAndFiles = meta.story({
  args: {
    syncsContacts: false,
    mountsFiles: true,
    state: {
      ...some,
      dialog: { kind: "revoking", name: "Laptop zu Hause", notice: "none" },
    },
  },
  play: async () => {
    const dialog = within(lastDialog());
    await expect(
      dialog.getByText(/Die Termine verschwinden.*Auch die Dateiablage/),
    ).toBeVisible();
    await expect(dialog.queryAllByText(/Kontakte/)).toHaveLength(0);
  },
});

export const RevocationFailed = meta.story({
  args: {
    state: {
      ...some,
      dialog: { kind: "revoking", name: "Laptop zu Hause", notice: "failed" },
    },
  },
});

export const Removed = meta.story({
  args: {
    state: {
      ...some,
      toast: { kind: "removed", key: 1, name: "Altes Handy" },
    },
  },
});

function many(count: number): readonly DeviceEntry[] {
  return Array.from({ length: count }, (_, index) => ({
    ...laptop,
    id: `d-${index}`,
    name: `Gerät ${index + 1}`,
  }));
}

/** Both themes open their dialog; the last one is on top. */
function lastDialog(): HTMLElement {
  const dialogs = [
    ...screen.queryAllByRole("dialog"),
    ...screen.queryAllByRole("alertdialog"),
  ];
  const last = dialogs.at(-1);
  if (last === undefined) {
    throw new Error("No dialog is open.");
  }
  return last;
}
