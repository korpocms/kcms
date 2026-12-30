import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type ImportPreviewRows,
  type ImportState,
  ImportView,
} from "./import-view";

const ASKANIA = {
  key: "askania-burgundia",
  title: "KStV Askania-Burgundia",
  city: "Bonn",
};
const ARMINIA = { key: "arminia", title: "KStV Arminia", city: "Bonn" };
const ZOLLERN = { key: "zollern", title: "KStV Zollern", city: "Tübingen" };
const RHENO = {
  key: "rheno-palatia",
  title: "KStV Rheno-Palatia",
  city: "Köln",
};

const NOTHING: ImportPreviewRows = {
  added: [],
  changed: [],
  takenOver: [],
  ambiguous: [],
  unchanged: 0,
  unknownColours: [],
  unresolved: [],
};

const EVERY_KIND: ImportPreviewRows = {
  added: [ARMINIA, RHENO],
  changed: [{ ...ZOLLERN, fields: ["phone", "email", "colours"] }],
  takenOver: [{ ...ASKANIA, cleared: ["phone", "motto"] }],
  ambiguous: [RHENO],
  unchanged: 118,
  unknownColours: ["Mint", "Petrol"],
  unresolved: [{ key: "arminia", field: "mother", missing: "alemannia" }],
};

const previewing = (
  rows: ImportPreviewRows,
  apply: "enabled" | "disabled" | "pending" = "enabled",
): ImportState => ({
  kind: "preview",
  fileName: "kv-verbandsverzeichnis.json",
  preview: rows,
  apply,
  problem: "none",
});

/** The body of the page, where the modal lies over everything. */
const page = (canvasElement: HTMLElement) =>
  within(canvasElement.ownerDocument.body);

/** The first of the elements, as the story renders in every theme. */
const first = (elements: HTMLElement[]): HTMLElement =>
  elements[0] as HTMLElement;

const meta = preview.meta({
  title: "Features/Organizations/Import",
  component: ImportView,
  parameters: {
    layout: "padded",
    overlay: true,
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: { kind: "pick", problem: { kind: "none" } },
    onOpen: fn(),
    onFiles: fn(),
    onApply: fn(),
    onOtherFile: fn(),
    onOpenPalette: fn(),
    onClose: fn(),
  },
});

/** The pick step: what the file is, and that the preview saves nothing. */
export const Pick = meta.story({
  play: async ({ args, canvasElement }) => {
    const body = page(canvasElement);
    await expect(
      first(body.getAllByText(/bis dahin wird nichts gespeichert/)),
    ).toBeInTheDocument();
    await userEvent.click(
      first(body.getAllByRole("button", { name: "Abbrechen" })),
    );
    await expect(args.onClose).toHaveBeenCalled();
  },
});

/** The chosen file while the server checks it. */
export const Checking = meta.story({
  args: {
    state: { kind: "previewing", fileName: "kv-verbandsverzeichnis.json" },
  },
});

/**
 * A preview with every kind: the figures, the new and changed entries,
 * the warning about the entry added by hand, the ambiguous entry, the
 * unknown colours, and the reference no organization has.
 */
export const PreviewWithEveryKind = meta.story({
  args: { state: previewing(EVERY_KIND) },
  play: async ({ args, canvasElement }) => {
    const body = page(canvasElement);
    await expect(first(body.getAllByText("118"))).toBeInTheDocument();
    await expect(
      first(body.getAllByText(/Telefon, E-Mail und Farben/)),
    ).toBeInTheDocument();
    await expect(
      first(body.getAllByText(/ohne Zeichenfarbe in die Palette aufgenommen/)),
    ).toBeInTheDocument();
    for (const apply of body.getAllByRole("button", { name: "Importieren" })) {
      await userEvent.click(apply);
    }
    await expect(args.onApply).toHaveBeenCalled();
    for (const other of body.getAllByRole("button", { name: "Andere Datei" })) {
      await userEvent.click(other);
    }
    await expect(args.onOtherFile).toHaveBeenCalled();
  },
});

/** A file that changes nothing: "Importieren" stays disabled. */
export const PreviewOnlyUnchanged = meta.story({
  args: { state: previewing({ ...NOTHING, unchanged: 120 }, "disabled") },
  play: async ({ canvasElement }) => {
    const body = page(canvasElement);
    await expect(
      first(body.getAllByText(/Die Datei ändert nichts/)),
    ).toBeInTheDocument();
    for (const button of body.getAllByRole("button", { name: "Importieren" })) {
      await expect(button).toBeDisabled();
    }
  },
});

/** An entry added by hand that the file takes over, naming what it clears. */
export const TakeoverWarning = meta.story({
  args: {
    state: previewing({
      ...NOTHING,
      takenOver: [
        { ...ASKANIA, cleared: ["phone", "motto"] },
        { ...RHENO, cleared: [] },
      ],
    }),
  },
  play: async ({ canvasElement }) => {
    const body = page(canvasElement);
    await expect(
      first(
        body.getAllByText(
          "KStV Askania-Burgundia · Bonn wurde von Hand angelegt; die Datei ersetzt alle Angaben, Telefon und Wahlspruch werden geleert.",
        ),
      ),
    ).toBeInTheDocument();
    await expect(
      first(
        body.getAllByText(
          "KStV Rheno-Palatia · Köln wurde von Hand angelegt; die Datei ersetzt alle Angaben.",
        ),
      ),
    ).toBeInTheDocument();
  },
});

/** A refused file on the pick step, with the place in it and why. */
export const InvalidFile = meta.story({
  args: {
    state: {
      kind: "pick",
      problem: {
        kind: "invalid",
        reason: "invalid-value",
        path: "organizations[12].colours.stripes",
      },
    },
  },
  play: async ({ canvasElement }) => {
    await expect(
      first(
        page(canvasElement).getAllByText(
          /fehlerhaft bei organizations\[12\]\.colours\.stripes/,
        ),
      ),
    ).toBeInTheDocument();
  },
});

/** While the import runs: "Importieren" pending, the file stays. */
export const Applying = meta.story({
  args: { state: previewing(EVERY_KIND, "pending") },
  play: async ({ canvasElement }) => {
    for (const button of page(canvasElement).getAllByRole("button", {
      name: "Andere Datei",
    })) {
      await expect(button).toBeDisabled();
    }
  },
});

/** The import done, without colours to fill in. */
export const Done = meta.story({
  args: {
    state: {
      kind: "done",
      added: 2,
      changed: 1,
      takenOver: 1,
      coloursAdded: [],
    },
  },
  play: async ({ args, canvasElement }) => {
    const body = page(canvasElement);
    await expect(
      first(
        body.getAllByText(
          "2 Einträge neu, 1 Eintrag geändert, 1 Eintrag übernommen.",
        ),
      ),
    ).toBeInTheDocument();
    await expect(
      body.queryAllByRole("button", {
        name: "Zeichenfarben in der Farbpalette ergänzen",
      }),
    ).toEqual([]);
    await userEvent.click(
      first(body.getAllByRole("button", { name: "Schließen" })),
    );
    await expect(args.onClose).toHaveBeenCalled();
  },
});

/** The import done with colours added: a link leads to the palette. */
export const DoneWithColours = meta.story({
  args: {
    state: {
      kind: "done",
      added: 2,
      changed: 0,
      takenOver: 0,
      coloursAdded: ["Mint", "Petrol"],
    },
  },
  play: async ({ args, canvasElement }) => {
    for (const link of page(canvasElement).getAllByRole("button", {
      name: "Zeichenfarben in der Farbpalette ergänzen",
    })) {
      await userEvent.click(link);
    }
    await expect(args.onOpenPalette).toHaveBeenCalled();
  },
});

/** The preview could not be loaded: back on the pick step. */
export const Failure = meta.story({
  args: { state: { kind: "pick", problem: { kind: "failed" } } },
  play: async ({ canvasElement }) => {
    await expect(
      first(page(canvasElement).getAllByText(/hat gerade nicht geklappt/)),
    ).toBeInTheDocument();
  },
});

/** The import failed: the preview stays, with the failure above it. */
export const ImportFailed = meta.story({
  args: {
    state: {
      kind: "preview",
      fileName: "kv-verbandsverzeichnis.json",
      preview: EVERY_KIND,
      apply: "enabled",
      problem: "failed",
    },
  },
});
