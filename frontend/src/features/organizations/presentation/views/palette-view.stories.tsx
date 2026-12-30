import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type PaletteEditor,
  type PaletteRecord,
  type PaletteRow,
  type PaletteState,
  PaletteView,
} from "./palette-view";

const text = (value: string) => ({ kind: "text" as const, text: value });
const EMPTY = { kind: "empty" as const };

const ROWS: readonly PaletteRow[] = [
  {
    id: "c-gold",
    name: "Gold",
    swatch: { kind: "drawn", colour: "#D4A72C" },
    aliases: text("golden"),
    groundPhrase: "auf goldenem Grund",
    usage: 12,
  },
  {
    id: "c-mint",
    name: "Mint",
    swatch: { kind: "missing" },
    aliases: EMPTY,
    groundPhrase: "auf mintem Grund",
    usage: 0,
  },
  {
    id: "c-rosa",
    name: "Rosa",
    swatch: { kind: "drawn", colour: "#F4A6C0" },
    aliases: EMPTY,
    groundPhrase: "auf rosa Grund",
    usage: 1,
  },
  {
    id: "c-white",
    name: "Weiß",
    swatch: { kind: "drawn", colour: "#FFFFFF" },
    aliases: text("weiss"),
    groundPhrase: "auf weißem Grund",
    usage: 30,
  },
];

const loaded: PaletteState = {
  list: { kind: "loaded", rows: ROWS },
  selectedId: undefined,
  detail: { kind: "none" },
  dialog: { kind: "none" },
  notice: "none",
  toast: { kind: "none" },
  busy: "enabled",
};

const GOLD: PaletteRecord = {
  id: "c-gold",
  name: "Gold",
  swatch: { kind: "drawn", colour: "#D4A72C" },
  sample: {
    parts: [
      { units: 13.5, colour: "#D4A72C" },
      { units: 13.5, colour: "#1C1B1F" },
    ],
    text: "Gold-Schwarz",
  },
  aliases: text("golden"),
  groundPhrase: "auf goldenem Grund",
  percussionPhrase: "mit goldener Perkussion",
  usage: 12,
};

const MINT: PaletteRecord = {
  id: "c-mint",
  name: "Mint",
  swatch: { kind: "missing" },
  sample: {
    parts: [
      { units: 13.5, colour: null },
      { units: 13.5, colour: "#FFFFFF" },
    ],
    text: "Mint-Weiß",
  },
  aliases: EMPTY,
  groundPhrase: "auf mintem Grund",
  percussionPhrase: "mit minter Perkussion",
  usage: 0,
};

const editor = (changes: Partial<PaletteEditor>): PaletteState["dialog"] => ({
  kind: "edit",
  mode: "change",
  form: {
    name: "Gold",
    aliases: "golden",
    adjective: "golden",
    invariable: false,
    drawing: "#D4A72C",
  },
  problems: {
    name: "none",
    aliases: "none",
    adjective: "none",
    drawing: "none",
  },
  phrases: {
    kind: "phrases",
    ground: "auf goldenem Grund",
    percussion: "mit goldener Perkussion",
  },
  picker: "#d4a72c",
  ...changes,
});

const meta = preview.meta({
  title: "Features/Organizations/Palette",
  component: PaletteView,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: loaded,
    onBack: fn(),
    onSelect: fn(),
    onDetailClose: fn(),
    onCreate: fn(),
    onEdit: fn(),
    onDelete: fn(),
    onFieldChange: fn(),
    onInvariableChange: fn(),
    onDialogSubmit: fn(),
    onDialogClose: fn(),
  },
});

function topmost(canvasElement: HTMLElement): ReturnType<typeof within> {
  const body = canvasElement.ownerDocument.body;
  return within(within(body).queryAllByRole("dialog").at(-1) ?? body);
}

/** Every colour with its swatch, spellings, adjective, and usage. */
export const List = meta.story({
  play: async ({ canvas, args }) => {
    await expect(
      canvas.getAllByRole("heading", { level: 1, name: "Farbpalette" })[0],
    ).toBeVisible();
    await expect(canvas.getAllByText("4 Farben")[0]).toBeVisible();
    await expect(canvas.getAllByText("Zeichenfarbe fehlt")[0]).toBeVisible();
    await expect(canvas.getAllByText("auf rosa Grund")[0]).toBeVisible();
    await userEvent.click(canvas.getAllByText("Weiß")[0] as HTMLElement);
    await expect(args.onSelect).toHaveBeenCalledWith("c-white");
    await userEvent.click(
      canvas.getAllByRole("button", {
        name: "Korporationen",
      })[0] as HTMLElement,
    );
    await expect(args.onBack).toHaveBeenCalled();
    await userEvent.click(
      canvas.getAllByRole("button", {
        name: "Farbe hinzufügen",
      })[0] as HTMLElement,
    );
    await expect(args.onCreate).toHaveBeenCalled();
  },
});

/** A colour in use beside the list: it cannot be deleted, and says why. */
export const InUse = meta.story({
  args: {
    state: {
      ...loaded,
      selectedId: "c-gold",
      detail: { kind: "loaded", record: GOLD },
      toast: { kind: "saved", key: 1 },
    },
  },
  play: async ({ args, canvasElement }) => {
    await screen.findAllByRole("dialog");
    const panel = topmost(canvasElement);
    await expect(panel.getByRole("heading", { name: "Gold" })).toBeVisible();
    await expect(
      panel.getByText("auf goldenem Grund · mit goldener Perkussion"),
    ).toBeVisible();
    await expect(
      panel.getByRole("img", { name: "Gold-Schwarz" }),
    ).toBeVisible();
    await userEvent.click(panel.getByRole("button", { name: "Bearbeiten" }));
    await expect(args.onEdit).toHaveBeenCalled();
    await userEvent.click(
      panel.getByRole("button", { name: "Aktionen für Gold" }),
    );
    const menu = await screen.findByRole("menu");
    const remove = within(menu).getByRole("menuitem", {
      name: "Löschen In 12 Einträgen verwendet, daher nicht löschbar",
    });
    await expect(remove).toHaveAttribute("aria-disabled", "true");
  },
});

/** An unused colour without a drawing colour: it can be deleted. */
export const Unused = meta.story({
  args: {
    state: {
      ...loaded,
      selectedId: "c-mint",
      detail: { kind: "loaded", record: MINT },
    },
  },
  play: async ({ args, canvasElement }) => {
    await screen.findAllByRole("dialog");
    const panel = topmost(canvasElement);
    await expect(panel.getAllByText("Noch nicht verwendet")[0]).toBeVisible();
    await expect(panel.getByText("fehlt")).toBeVisible();
    await userEvent.click(
      panel.getByRole("button", { name: "Aktionen für Mint" }),
    );
    const menu = await screen.findByRole("menu");
    await userEvent.click(
      within(menu).getByRole("menuitem", { name: "Löschen" }),
    );
    await expect(args.onDelete).toHaveBeenCalled();
  },
});

/** A new colour: empty, without phrases until the adjective is typed. */
export const Create = meta.story({
  args: {
    state: {
      ...loaded,
      dialog: editor({
        mode: "create",
        form: {
          name: "",
          aliases: "",
          adjective: "",
          invariable: false,
          drawing: "",
        },
        phrases: { kind: "none" },
        picker: "#808080",
      }),
    },
  },
  play: async ({ args, canvasElement }) => {
    const dialog = topmost(canvasElement);
    await expect(
      dialog.getByRole("heading", { name: "Farbe hinzufügen" }),
    ).toBeVisible();
    await expect(dialog.getByText(/Andere Farben brauchen/)).toBeVisible();
    await userEvent.type(dialog.getByRole("textbox", { name: /^Name/ }), "M");
    await expect(args.onFieldChange).toHaveBeenCalledWith("name", "M");
    await userEvent.click(
      dialog.getByRole("checkbox", { name: /Wird nicht gebeugt/ }),
    );
    await expect(args.onInvariableChange).toHaveBeenCalledWith(true);
    await userEvent.click(dialog.getByRole("button", { name: "Speichern" }));
    await expect(args.onDialogSubmit).toHaveBeenCalled();
  },
});

/** A colour that is not inflected, with its live phrases. */
export const EditInvariable = meta.story({
  args: {
    state: {
      ...loaded,
      selectedId: "c-rosa",
      dialog: editor({
        form: {
          name: "Rosa",
          aliases: "",
          adjective: "rosa",
          invariable: true,
          drawing: "#F4A6C0",
        },
        phrases: {
          kind: "phrases",
          ground: "auf rosa Grund",
          percussion: "mit rosa Perkussion",
        },
        picker: "#f4a6c0",
      }),
    },
  },
  play: async ({ canvasElement }) => {
    const dialog = topmost(canvasElement);
    await expect(
      dialog.getByText("Im Text: auf rosa Grund · mit rosa Perkussion"),
    ).toBeVisible();
    await expect(
      dialog.getByRole("checkbox", { name: /Wird nicht gebeugt/ }),
    ).toBeChecked();
  },
});

/** The server refused the name, a spelling, and the drawing colour. */
export const EditRefused = meta.story({
  args: {
    state: {
      ...loaded,
      selectedId: "c-gold",
      dialog: editor({
        form: {
          name: "Weiß",
          aliases: "golden, silbern",
          adjective: "golden",
          invariable: false,
          drawing: "#D4A7",
        },
        problems: {
          name: "taken",
          aliases: "taken",
          adjective: "none",
          drawing: "invalid",
        },
      }),
    },
  },
  play: async ({ canvasElement }) => {
    const dialog = topmost(canvasElement);
    await expect(
      dialog.getByText(/So heißt schon eine andere Farbe/),
    ).toBeVisible();
    await expect(
      dialog.getByText(/gehört schon zu einer anderen Farbe/),
    ).toBeVisible();
    await expect(dialog.getByText(/sechs Hex-Ziffern/)).toBeVisible();
  },
});

/** The question before an unused colour is deleted. */
export const DeleteConfirm = meta.story({
  args: {
    state: {
      ...loaded,
      selectedId: "c-mint",
      detail: { kind: "loaded", record: MINT },
      dialog: { kind: "delete", name: "Mint" },
    },
  },
  play: async ({ args }) => {
    const [dialog] = await screen.findAllByRole("alertdialog");
    await userEvent.click(
      within(dialog as HTMLElement).getByRole("button", { name: "Löschen" }),
    );
    await expect(args.onDialogSubmit).toHaveBeenCalled();
  },
});

/** Deleting was refused: an organization uses the colour by now. */
export const DeleteRefused = meta.story({
  args: {
    state: {
      ...loaded,
      selectedId: "c-mint",
      detail: { kind: "loaded", record: MINT },
      notice: "in-use",
    },
  },
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(
        topmost(canvasElement).getByText(/Inzwischen verwendet/),
      ).toBeVisible(),
    );
  },
});

/** The palette holds no colour yet. */
export const Empty = meta.story({
  args: { state: { ...loaded, list: { kind: "empty" } } },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Noch keine Farben")[0]).toBeVisible();
  },
});

export const Loading = meta.story({
  args: { state: { ...loaded, list: { kind: "loading" } } },
});

export const Failed = meta.story({
  args: { state: { ...loaded, list: { kind: "failed" } } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Die Farbpalette konnte nicht geladen werden.")[0],
    ).toBeVisible();
  },
});
