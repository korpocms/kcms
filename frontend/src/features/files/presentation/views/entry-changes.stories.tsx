import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { ChangeDialog, type ChangesState, SelectionBar } from "./entry-changes";

const none: ChangesState = {
  selected: [],
  isSelecting: false,
  dialog: { kind: "none" },
};

const meta = preview.meta({
  title: "Features/Files/EntryChanges",
  component: ChangeDialog,
  parameters: {
    layout: "fullscreen",
    overlay: true,
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: none,
    onSelectionChange: fn(),
    onStartSelecting: fn(),
    onStopSelecting: fn(),
    onRename: fn(),
    onMove: fn(),
    onDelete: fn(),
    onNameChange: fn(),
    onPickerOpen: fn(),
    onPickerBack: fn(),
    onConflictChoice: fn(),
    onSubmit: fn(),
    onClose: fn(),
  },
});

/** The floating bar while selecting, with two entries selected. */
export const Bar = meta.story({
  parameters: { overlay: false },
  args: {
    state: {
      selected: ["f-1", "f-3"],
      isSelecting: true,
      dialog: { kind: "none" },
    },
  },
  render: (args) => <SelectionBar {...args} />,
  play: async ({ args, canvas }) => {
    await expect(canvas.getAllByText("2 ausgewählt")[0]).toBeVisible();
    const [move] = canvas.getAllByRole("button", { name: "Verschieben …" });
    await userEvent.click(move as HTMLElement);
    await expect(args.onMove).toHaveBeenCalledWith(["f-1", "f-3"]);
  },
});

/** The bar while selecting, before anything is selected. */
export const BarEmpty = meta.story({
  parameters: { overlay: false },
  args: { state: { ...none, isSelecting: true } },
  render: (args) => <SelectionBar {...args} />,
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Noch nichts ausgewählt")[0],
    ).toBeVisible();
  },
});

export const Rename = meta.story({
  parameters: { overlay: true },
  args: {
    state: {
      selected: [],
      isSelecting: false,
      dialog: {
        kind: "rename",
        original: "Leergut",
        name: "Leergut 2026",
        field: "taken",
        problem: "none",
        busy: "enabled",
      },
    },
  },
  play: async ({ args, canvasElement }) => {
    const dialog = within(lastDialog(canvasElement));
    await expect(
      dialog.getByRole("heading", { name: "„Leergut“ umbenennen" }),
    ).toBeVisible();
    await expect(
      dialog.getByText("Diesen Namen gibt es hier schon."),
    ).toBeVisible();
    await userEvent.click(dialog.getByRole("button", { name: "Umbenennen" }));
    await expect(args.onSubmit).toHaveBeenCalledTimes(1);
  },
});

export const Move = meta.story({
  parameters: { overlay: true },
  args: {
    state: {
      selected: ["f-1", "f-3"],
      isSelecting: true,
      dialog: {
        kind: "move",
        what: { count: 2, name: "Bierrechnung_Januar.pdf" },
        picker: {
          location: { kind: "directory", name: "Archiv", path: ["Vorstand"] },
          folders: {
            kind: "loaded",
            items: [{ id: "d-9", name: "2025" }],
          },
          target: {
            kind: "chosen",
            name: "Archiv",
            preview: {
              kind: "loaded",
              gains: ["Senior"],
              loses: ["Bierwart"],
              conflicts: { kind: "some", names: ["Strichliste_Vorlage.pdf"] },
            },
          },
        },
        onConflict: "keepBoth",
        problem: "none",
        submit: "enabled",
      },
    },
  },
  play: async ({ args, canvasElement }) => {
    const dialog = within(lastDialog(canvasElement));
    await expect(
      dialog.getByRole("heading", { name: "2 Einträge verschieben" }),
    ).toBeVisible();
    await expect(
      dialog.getByText("Bierwart verliert Lesezugriff"),
    ).toBeVisible();
    await expect(dialog.getByText("Senior erhält Lesezugriff")).toBeVisible();
    await expect(dialog.getByText("Strichliste_Vorlage.pdf")).toBeVisible();
    await expect(
      dialog.getByRole("radio", { name: /Beide behalten/ }),
    ).toBeChecked();
    await userEvent.click(dialog.getByRole("radio", { name: /Ersetzen/ }));
    await expect(args.onConflictChoice).toHaveBeenCalledWith("replace");
    await userEvent.click(dialog.getByRole("button", { name: "Öffnen" }));
    await expect(args.onPickerOpen).toHaveBeenCalledWith("d-9");
    await userEvent.click(dialog.getByRole("button", { name: "Zurück" }));
    await expect(args.onPickerBack).toHaveBeenCalledTimes(1);
    await userEvent.click(
      dialog.getByRole("button", { name: "Nach „Archiv“ verschieben" }),
    );
    await expect(args.onSubmit).toHaveBeenCalledTimes(1);
  },
});

export const MoveIntoItself = meta.story({
  parameters: { overlay: true },
  args: {
    state: {
      selected: [],
      isSelecting: false,
      dialog: {
        kind: "move",
        what: { count: 1, name: "Leergut" },
        picker: {
          location: { kind: "top" },
          folders: {
            kind: "loaded",
            items: [
              { id: "r-1", name: "Bierwart" },
              { id: "r-2", name: "Kassenwart" },
            ],
          },
          target: { kind: "unavailable", reason: "top" },
        },
        onConflict: "keepBoth",
        problem: "intoOwnSubtree",
        submit: "disabled",
      },
    },
  },
  play: async ({ canvasElement }) => {
    const dialog = within(lastDialog(canvasElement));
    await expect(
      dialog.getByText(
        "Ein Ordner kann nicht in sich selbst verschoben werden.",
      ),
    ).toBeVisible();
    await expect(
      dialog.getByRole("button", { name: "Verschieben" }),
    ).toBeDisabled();
  },
});

export const Delete = meta.story({
  parameters: { overlay: true },
  args: {
    state: {
      selected: [],
      isSelecting: false,
      dialog: {
        kind: "delete",
        preview: { kind: "loaded", files: 37, directories: 4 },
        problem: "none",
        submit: "enabled",
      },
    },
  },
  play: async ({ args, canvasElement }) => {
    const dialog = within(lastDialog(canvasElement, "alertdialog"));
    await expect(
      dialog.getByRole("heading", {
        name: "37 Dateien und 4 Ordner endgültig löschen?",
      }),
    ).toBeVisible();
    await userEvent.click(
      dialog.getByRole("button", { name: "Endgültig löschen" }),
    );
    await expect(args.onSubmit).toHaveBeenCalledTimes(1);
  },
});

export const DeleteDuringBackup = meta.story({
  parameters: { overlay: true },
  args: {
    state: {
      selected: [],
      isSelecting: false,
      dialog: {
        kind: "delete",
        preview: { kind: "loaded", files: 1, directories: 0 },
        problem: "backup",
        submit: "enabled",
      },
    },
  },
  play: async ({ canvasElement }) => {
    const dialog = within(lastDialog(canvasElement, "alertdialog"));
    await expect(
      dialog.getByRole("heading", { name: "1 Datei endgültig löschen?" }),
    ).toBeVisible();
    await expect(
      dialog.getByText(
        "Gerade läuft eine Sicherung. Löschen ist danach wieder möglich.",
      ),
    ).toBeVisible();
  },
});

/**
 * The dialog opened last; a story renders once per theme, and only the
 * last one takes input.
 */
function lastDialog(
  canvasElement: HTMLElement,
  kind: "dialog" | "alertdialog" = "dialog",
): HTMLElement {
  const dialog = within(canvasElement.ownerDocument.body)
    .getAllByRole(kind)
    .at(-1);
  if (dialog === undefined) {
    throw new Error("No dialog is open.");
  }
  return dialog;
}
