import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type ColourEditorState,
  type ColourOption,
  type ManageEditor,
  type ManageFilter,
  type ManageRecord,
  type ManageRow,
  type ManageState,
  ManageView,
  type OrganizationChoice,
  type OrganizationForm,
} from "./manage-view";

const BAND = {
  kind: "band" as const,
  parts: [
    { units: 1, colour: "#C0C4CA" },
    { units: 4, colour: "#FFFFFF" },
    { units: 9.5, colour: "#1E7B34" },
    { units: 9.5, colour: "#1C1B1F" },
    { units: 4, colour: "#FFFFFF" },
    { units: 1, colour: "#C0C4CA" },
  ],
  text: "Grün-Schwarz auf weißem Grund mit silberner Perkussion",
};

const text = (value: string) => ({ kind: "text" as const, text: value });
const EMPTY = { kind: "empty" as const };

const ROWS: readonly ManageRow[] = [
  {
    id: "o-1",
    name: "Askania-Burgundia",
    abbreviation: text("Ask-Bg"),
    type: text("KStV"),
    city: "Bonn",
    umbrella: { kind: "numbered", umbrella: "KV", number: "85" },
    colours: BAND,
  },
  {
    id: "o-2",
    name: "Ortszirkel Bonn",
    abbreviation: EMPTY,
    type: EMPTY,
    city: "Bonn",
    umbrella: { kind: "none" },
    colours: { kind: "none" },
  },
  {
    id: "o-3",
    name: "Rheno-Palatia",
    abbreviation: text("RP"),
    type: text("AV"),
    city: "Köln",
    umbrella: { kind: "named", umbrella: "KV" },
    colours: BAND,
  },
];

const multi = (id: string, all: readonly string[], selected = all) => ({
  kind: "multi" as const,
  id,
  selectedIds: selected,
  defaultIds: all,
  isSet: selected.length !== all.length,
  onUnset: fn(),
  onChange: fn(),
});

const FILTER: ManageFilter = {
  type: {
    ...multi("type", ["named:AV", "named:KStV", "none"]),
    options: [
      { id: "named:AV", kind: "named", label: "AV" },
      { id: "named:KStV", kind: "named", label: "KStV" },
      { id: "none", kind: "none" },
    ],
  },
  umbrella: {
    ...multi("umbrella", ["named:KV", "none"]),
    options: [
      { id: "named:KV", kind: "named", label: "KV" },
      { id: "none", kind: "none" },
    ],
  },
  status: {
    ...multi("status", ["active", "suspended"]),
    options: [
      { id: "active" },
      { id: "suspended" },
      { id: "dissolved" },
      { id: "merged" },
    ],
  },
};

const loaded: ManageState = {
  query: "",
  filter: FILTER,
  list: { kind: "loaded", rows: ROWS, total: 4 },
  selectedId: undefined,
  detail: { kind: "none" },
  dialog: { kind: "none" },
  notice: "none",
  toast: { kind: "none" },
  busy: "enabled",
};

const ASKANIA: ManageRecord = {
  id: "o-1",
  name: "Askania-Burgundia",
  type: text("KStV"),
  abbreviation: text("Ask-Bg"),
  city: "Bonn",
  umbrella: { kind: "numbered", umbrella: "KV", number: "85" },
  status: "active",
  founded: text("06.12.1853"),
  website: {
    kind: "link",
    text: "askania-burgundia.example",
    href: "https://askania-burgundia.example",
  },
  mother: [
    {
      id: "o-3",
      href: "#rheno-palatia",
      type: text("AV"),
      name: "Rheno-Palatia",
      city: "Köln",
    },
  ],
  mergedInto: [],
  colours: BAND,
  contact: {
    addressExtra: EMPTY,
    street: text("Musterstraße 12"),
    postalCode: text("53113"),
    locality: text("Bonn"),
    phone: text("0228 123456"),
    email: EMPTY,
  },
  motto: text("In necessariis unitas"),
  colourVerse: EMPTY,
  anthem: text("Wir halten fest\nund treu zusammen."),
  foxVerse: EMPTY,
};

const selected: ManageState = {
  ...loaded,
  selectedId: "o-1",
  detail: { kind: "loaded", record: ASKANIA },
};

const choice = (row: ManageRow): OrganizationChoice => ({
  kind: "organization",
  id: row.id,
  type: row.type,
  name: row.name,
  city: row.city,
});

const NONE: OrganizationChoice = { kind: "none", id: "" };

const EMPTY_FORM: OrganizationForm = {
  name: "",
  abbreviation: "",
  type: "",
  city: "",
  umbrella: "",
  umbrellaNumber: "",
  status: "active",
  foundedDay: "",
  foundedMonth: "",
  foundedYear: "",
  website: "",
  motherId: null,
  mergedIntoId: null,
  addressExtra: "",
  street: "",
  postalCode: "",
  locality: "",
  phone: "",
  email: "",
  motto: "",
  colourVerse: "",
  anthem: "",
  foxVerse: "",
};

const ASKANIA_FORM: OrganizationForm = {
  ...EMPTY_FORM,
  name: "Askania-Burgundia",
  abbreviation: "Ask-Bg",
  type: "KStV",
  city: "Bonn",
  umbrella: "KV",
  umbrellaNumber: "85",
  foundedDay: "6",
  foundedMonth: "12",
  foundedYear: "1853",
  website: "askania-burgundia.example",
  motherId: "o-3",
  street: "Musterstraße 12",
  postalCode: "53113",
  locality: "Bonn",
  phone: "0228 123456",
  motto: "In necessariis unitas",
  anthem: "Wir halten fest\nund treu zusammen.",
};

const editor = (changes: Partial<ManageEditor>): ManageState["dialog"] => ({
  kind: "edit",
  section: "general",
  form: ASKANIA_FORM,
  problems: {
    name: "none",
    city: "none",
    founded: "none",
    mother: "none",
    mergedInto: "none",
  },
  typeSuggestions: ["AV", "KStV"],
  umbrellaSuggestions: ["KV"],
  mother: {
    chosen: choice(ROWS[2] as ManageRow),
    choices: [NONE, choice(ROWS[1] as ManageRow), choice(ROWS[2] as ManageRow)],
  },
  mergedInto: {
    chosen: NONE,
    choices: [NONE, choice(ROWS[1] as ManageRow), choice(ROWS[2] as ManageRow)],
  },
  duplicate: { kind: "none" },
  colours: { kind: "loading" },
  ...changes,
});

const OPTIONS: readonly ColourOption[] = [
  { id: "c-black", name: "Schwarz", drawing: "#1C1B1F" },
  { id: "c-green", name: "Grün", drawing: "#1E7B34" },
  { id: "c-white", name: "Weiß", drawing: "#FFFFFF" },
  { id: "c-silver", name: "Silber", drawing: "#C0C4CA" },
  { id: "c-gold", name: "Gold", drawing: "#D4A72C" },
  { id: "c-mint", name: "Mint", drawing: null },
];

const slot = (id: string) => ({ id, problem: "none" as const });

/** The colours of Askania-Burgundia in the colour editor. */
const COLOURS: Extract<ColourEditorState, { kind: "loaded" }> = {
  kind: "loaded",
  hasColours: true,
  stripes: [slot("c-green"), slot("c-black")],
  groundId: "c-white",
  percussion: "same",
  percussionTop: slot("c-silver"),
  percussionBottom: slot("c-silver"),
  options: OPTIONS,
  addStripe: "enabled",
  removeStripe: "disabled",
  preview: BAND,
};

const colourEditor = (
  changes: Partial<typeof COLOURS>,
): ManageState["dialog"] =>
  editor({ section: "colours", colours: { ...COLOURS, ...changes } });

const meta = preview.meta({
  title: "Features/Organizations/Manage",
  component: ManageView,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: loaded,
    onQueryChange: fn(),
    onFilterReset: fn(),
    onSelect: fn(),
    onDetailClose: fn(),
    onOpenPage: fn(),
    onCreate: fn(),
    onEdit: fn(),
    onDelete: fn(),
    onFieldChange: fn(),
    onStatusChange: fn(),
    onMotherChange: fn(),
    onMergedIntoChange: fn(),
    onColourChange: fn(),
    onOpenPalette: fn(),
    onDialogSubmit: fn(),
    onDialogClose: fn(),
    importDialog: {
      state: { kind: "closed" },
      onOpen: fn(),
      onFiles: fn(),
      onApply: fn(),
      onOtherFile: fn(),
      onOpenPalette: fn(),
      onClose: fn(),
    },
  },
});

function topmost(canvasElement: HTMLElement): ReturnType<typeof within> {
  const body = canvasElement.ownerDocument.body;
  return within(within(body).queryAllByRole("dialog").at(-1) ?? body);
}

/** The list without a chosen organization: band, type, name, city, Dachverband. */
export const List = meta.story({
  play: async ({ canvas, args }) => {
    await expect(
      canvas.getAllByRole("heading", { level: 1, name: "Korporationen" })[0],
    ).toBeVisible();
    await expect(canvas.getAllByText("3 von 4 Korporationen")[0]).toBeVisible();
    await expect(canvas.getAllByText("KV · 85")[0]).toBeVisible();
    await expect(
      canvas.getAllByRole("rowheader", { name: /^Askania-Burgundia/ })[0],
    ).toBeVisible();
    await userEvent.click(
      canvas.getAllByText("Rheno-Palatia")[0] as HTMLElement,
    );
    await expect(args.onSelect).toHaveBeenCalledWith("o-3");
    await userEvent.click(
      canvas.getAllByRole("button", {
        name: "Eintrag anlegen",
      })[0] as HTMLElement,
    );
    await expect(args.onCreate).toHaveBeenCalled();
  },
});

/**
 * The menu of the create button leads to the palette and opens the
 * import from a file.
 */
export const CreateMenu = meta.story({
  play: async ({ canvas, args }) => {
    const [menu] = canvas.getAllByRole("button", { name: "Weitere Aktionen" });
    await userEvent.click(menu as HTMLElement);
    await userEvent.click(
      await screen.findByRole("menuitem", { name: "Farbpalette" }),
    );
    await expect(args.onOpenPalette).toHaveBeenCalled();
    await userEvent.click(menu as HTMLElement);
    await userEvent.click(
      await screen.findByRole("menuitem", { name: "Aus Datei importieren" }),
    );
    await expect(args.importDialog.onOpen).toHaveBeenCalled();
  },
});

/** The chosen organization beside the list, every section with its editor. */
export const WithRecord = meta.story({
  args: { state: { ...selected, toast: { kind: "saved", key: 1 } } },
  play: async ({ args, canvasElement }) => {
    await screen.findAllByRole("dialog");
    const panel = topmost(canvasElement);
    await expect(
      panel.getByRole("heading", { name: "KStV Askania-Burgundia" }),
    ).toBeVisible();
    await expect(panel.getByText("Ask-Bg · Bonn")).toBeVisible();
    await expect(
      panel.getByRole("link", { name: "AV Rheno-Palatia · Köln" }),
    ).toHaveAttribute("href", "#rheno-palatia");
    for (const [title, section] of [
      ["Farben", "colours"],
      ["Allgemeines", "general"],
      ["Kontakt", "contact"],
      ["Wahlspruch und Lieder", "songs"],
    ] as const) {
      const heading = panel.getByRole("heading", { name: title });
      await userEvent.click(
        within(heading.closest("section") as HTMLElement).getByRole("button", {
          name: "Bearbeiten",
        }),
      );
      await expect(args.onEdit).toHaveBeenCalledWith(section);
    }
    await userEvent.click(panel.getByRole("button", { name: "Seite öffnen" }));
    await expect(args.onOpenPage).toHaveBeenCalled();
    await userEvent.click(
      panel.getByRole("button", {
        name: "Aktionen für KStV Askania-Burgundia",
      }),
    );
    const menu = await screen.findByRole("menu");
    await userEvent.click(
      within(menu).getByRole("menuitem", { name: "Löschen" }),
    );
    await expect(args.onDelete).toHaveBeenCalled();
  },
});

/** The register holds no organization yet. */
export const Empty = meta.story({
  args: { state: { ...loaded, list: { kind: "empty" } } },
  play: async ({ canvas, args }) => {
    await expect(
      canvas.getAllByText("Noch keine Korporationen")[0],
    ).toBeVisible();
    const [create] = canvas
      .getAllByRole("button", { name: "Eintrag anlegen" })
      .slice(-1);
    await userEvent.click(create as HTMLElement);
    await expect(args.onCreate).toHaveBeenCalled();
  },
});

/** Nothing passes the search or the filter. */
export const NoMatch = meta.story({
  args: {
    state: {
      ...loaded,
      query: "Zollern",
      list: { kind: "loaded", rows: [], total: 4 },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText(
        "Keine Korporation passt zur Suche oder zum Filter.",
      )[0],
    ).toBeVisible();
  },
});

export const Loading = meta.story({
  args: { state: { ...loaded, list: { kind: "loading" } } },
});

export const Failed = meta.story({
  args: { state: { ...loaded, list: { kind: "failed" } } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Die Korporationen konnten nicht geladen werden.")[0],
    ).toBeVisible();
  },
});

/** The record panel while the record loads. */
export const RecordLoading = meta.story({
  args: {
    state: { ...loaded, selectedId: "o-1", detail: { kind: "loading" } },
  },
});

/** A new organization: the general fields, empty. */
export const Create = meta.story({
  args: {
    state: {
      ...loaded,
      dialog: editor({
        section: "create",
        form: EMPTY_FORM,
        mother: { chosen: NONE, choices: [NONE, ...ROWS.map(choice)] },
      }),
    },
  },
  play: async ({ args, canvasElement }) => {
    const dialog = topmost(canvasElement);
    await expect(
      dialog.getByRole("heading", { name: "Korporation anlegen" }),
    ).toBeVisible();
    await expect(
      dialog.queryByRole("combobox", { name: "fusioniert in" }),
    ).not.toBeInTheDocument();
    await userEvent.type(dialog.getByRole("textbox", { name: /^Name/ }), "A");
    await expect(args.onFieldChange).toHaveBeenCalledWith("name", "A");
    await userEvent.click(dialog.getByRole("button", { name: "Speichern" }));
    await expect(args.onDialogSubmit).toHaveBeenCalled();
  },
});

/** On create, an organization of the same name and city already exists. */
export const CreateDuplicate = meta.story({
  args: {
    state: {
      ...loaded,
      dialog: editor({
        section: "create",
        form: { ...EMPTY_FORM, name: "Askania-Burgundia", city: "bonn" },
        duplicate: {
          kind: "found",
          type: text("KStV"),
          name: "Askania-Burgundia",
          city: "Bonn",
        },
      }),
    },
  },
  play: async ({ canvasElement }) => {
    await expect(
      topmost(canvasElement).getByText(
        /KStV Askania-Burgundia · Bonn gibt es schon/,
      ),
    ).toBeVisible();
  },
});

/** The general fields of a merged organization, with field errors. */
export const EditGeneral = meta.story({
  args: {
    state: {
      ...selected,
      dialog: editor({
        form: { ...ASKANIA_FORM, status: "merged", foundedYear: "" },
        problems: {
          name: "none",
          city: "none",
          founded: "year-missing",
          mother: "cycle",
          mergedInto: "none",
        },
      }),
    },
  },
  play: async ({ canvasElement }) => {
    const dialog = topmost(canvasElement);
    await expect(dialog.getByText("Ohne Jahr geht es nicht.")).toBeVisible();
    await expect(dialog.getByText(/nicht ihre eigene Mutter/)).toBeVisible();
    await expect(
      dialog.getByRole("combobox", { name: "fusioniert in" }),
    ).toBeVisible();
  },
});

export const EditContact = meta.story({
  args: { state: { ...selected, dialog: editor({ section: "contact" }) } },
  play: async ({ canvasElement }) => {
    await expect(
      topmost(canvasElement).getByRole("textbox", {
        name: "Straße und Hausnummer",
      }),
    ).toHaveValue("Musterstraße 12");
  },
});

export const EditSongs = meta.story({
  args: { state: { ...selected, dialog: editor({ section: "songs" }) } },
  play: async ({ canvasElement }) => {
    await expect(
      topmost(canvasElement).getByRole("textbox", { name: "Bundeslied" }),
    ).toHaveValue("Wir halten fest\nund treu zusammen.");
  },
});

/** Saving was refused: the stored colours no longer fit the palette. */
export const SaveRefused = meta.story({
  args: {
    state: { ...selected, dialog: editor({}), notice: "colours" },
  },
  play: async ({ canvasElement }) => {
    await expect(
      topmost(canvasElement).getByText(/passen nicht mehr zur Farbpalette/),
    ).toBeVisible();
  },
});

/** The question before the chosen organization is deleted. */
export const DeleteConfirm = meta.story({
  args: {
    state: {
      ...selected,
      dialog: { kind: "delete", type: text("KStV"), name: "Askania-Burgundia" },
    },
  },
  play: async ({ args }) => {
    const [dialog] = await screen.findAllByRole("alertdialog");
    await expect(
      within(dialog as HTMLElement).getByText(
        /KStV Askania-Burgundia wird mit allen Angaben/,
      ),
    ).toBeVisible();
    await userEvent.click(
      within(dialog as HTMLElement).getByRole("button", { name: "Löschen" }),
    );
    await expect(args.onDialogSubmit).toHaveBeenCalled();
  },
});

/** Deleting was refused, as another organization refers to it. */
export const DeleteRefused = meta.story({
  args: { state: { ...selected, notice: "still-referenced" } },
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(
        topmost(canvasElement).getByText(/Sie ist Mutter einer anderen/),
      ).toBeVisible(),
    );
  },
});

/** The colour editor of an organization without colours. */
export const EditColoursNone = meta.story({
  args: {
    state: {
      ...selected,
      dialog: colourEditor({ hasColours: false, preview: { kind: "none" } }),
    },
  },
  play: async ({ args, canvasElement }) => {
    const dialog = topmost(canvasElement);
    await expect(
      dialog.getByRole("heading", { name: "Farben bearbeiten" }),
    ).toBeVisible();
    await expect(
      dialog.getByRole("radio", { name: "Keine Farben" }),
    ).toBeChecked();
    await expect(
      dialog.queryByRole("combobox", { name: "1. Streifen" }),
    ).not.toBeInTheDocument();
    await userEvent.click(dialog.getByRole("radio", { name: "Mit Farben" }));
    await expect(args.onColourChange).toHaveBeenCalledWith({
      kind: "has-colours",
      hasColours: true,
    });
  },
});

/** Two stripes on a Grund with one Perkussion, previewed as a band. */
export const EditColoursWithGround = meta.story({
  args: { state: { ...selected, dialog: colourEditor({}) } },
  play: async ({ args, canvasElement }) => {
    const dialog = topmost(canvasElement);
    await expect(
      dialog.getByRole("combobox", { name: "1. Streifen" }),
    ).toHaveValue("Grün");
    await expect(dialog.getByRole("combobox", { name: "Grund" })).toHaveValue(
      "Weiß",
    );
    await expect(
      dialog.getByRole("button", { name: "Unteren Streifen entfernen" }),
    ).toBeDisabled();
    await expect(
      dialog.getByRole("img", {
        name: "Grün-Schwarz auf weißem Grund mit silberner Perkussion",
      }),
    ).toBeVisible();
    await userEvent.click(
      dialog.getByRole("button", { name: "Streifen hinzufügen" }),
    );
    await expect(args.onColourChange).toHaveBeenCalledWith({
      kind: "add-stripe",
    });
  },
});

/** A Perkussion of two colours, with a colour not chosen yet. */
export const EditColoursSplitPercussion = meta.story({
  args: {
    state: {
      ...selected,
      dialog: colourEditor({
        stripes: [slot("c-black"), slot("c-white"), slot("c-gold")],
        groundId: "",
        percussion: "split",
        percussionTop: slot("c-gold"),
        percussionBottom: { id: "", problem: "missing" },
        addStripe: "enabled",
        removeStripe: "enabled",
        preview: { kind: "incomplete" },
      }),
    },
  },
  play: async ({ args, canvasElement }) => {
    const dialog = topmost(canvasElement);
    await expect(
      dialog.getByRole("combobox", { name: "Perkussion oben" }),
    ).toHaveValue("Gold");
    await expect(dialog.getByText("Bitte eine Farbe wählen.")).toBeVisible();
    await expect(dialog.getByText(/sobald jede Farbe gewählt/)).toBeVisible();
    await userEvent.click(dialog.getByRole("radio", { name: "Keine" }));
    await expect(args.onColourChange).toHaveBeenCalledWith({
      kind: "percussion",
      mode: "none",
    });
  },
});

/** A colour without a drawing colour shows hatched, in the list and the band. */
export const EditColoursMissingDrawing = meta.story({
  args: {
    state: {
      ...selected,
      dialog: colourEditor({
        stripes: [slot("c-mint"), slot("c-white")],
        groundId: "",
        percussion: "none",
        preview: {
          kind: "band",
          parts: [
            { units: 13.5, colour: null },
            { units: 13.5, colour: "#FFFFFF" },
          ],
          text: "Mint-Weiß",
        },
      }),
    },
  },
  play: async ({ canvasElement }) => {
    const dialog = topmost(canvasElement);
    await expect(
      dialog.getByRole("combobox", { name: "1. Streifen" }),
    ).toHaveValue("Mint");
    await expect(dialog.getByRole("img", { name: "Mint-Weiß" })).toBeVisible();
  },
});

/** The colour editor while the palette loads. */
export const EditColoursLoading = meta.story({
  args: {
    state: {
      ...selected,
      dialog: editor({ section: "colours", colours: { kind: "loading" } }),
    },
  },
});
