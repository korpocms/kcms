import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import type { ChangesProps, ChangesState } from "./entry-changes";
import { type FileRowItem, type FilesState, FilesView } from "./files-view";

const rows: readonly FileRowItem[] = [
  {
    kind: "directory",
    id: "d-1",
    name: "Belege Brauerei",
    updatedAt: "2026-11-14T09:12:00Z",
    updatedBy: "Jonas Keller",
  },
  {
    kind: "directory",
    id: "d-2",
    name: "Leergut",
    updatedAt: "2026-10-02T17:40:00Z",
    updatedBy: "Lukas Brandt",
  },
  {
    kind: "file",
    id: "f-1",
    name: "Bierrechnung_Januar.pdf",
    updatedAt: "2026-02-03T10:00:00Z",
    updatedBy: "Lukas Brandt",
    size: 188_416,
    isViewable: true,
  },
  {
    kind: "file",
    id: "f-2",
    name: "Bestandsliste_Keller.xlsx",
    updatedAt: "2026-11-18T20:15:00Z",
    updatedBy: "Jonas Keller",
    size: 43_008,
    isViewable: false,
  },
  {
    kind: "file",
    id: "f-3",
    name: "Strichliste_Vorlage.pdf",
    updatedAt: "2026-05-15T08:30:00Z",
    updatedBy: "Lukas Brandt",
    size: 5_452_595,
    isViewable: true,
  },
];

const roots: readonly FileRowItem[] = [
  {
    kind: "directory",
    id: "r-1",
    name: "Bierwart",
    updatedAt: "2026-11-18T20:15:00Z",
    updatedBy: "Jonas Keller",
  },
  {
    kind: "directory",
    id: "r-2",
    name: "Kassenwart",
    updatedAt: "2026-09-30T12:00:00Z",
    updatedBy: "Anna Schulz",
  },
];

const directory: FilesState = {
  home: "/app/dateiablage",
  page: {
    kind: "directory",
    id: "d-2026",
    name: "2026",
    href: "/app/dateiablage/d-2026",
    path: [{ name: "Bierwart", href: "/app/dateiablage/r-1" }],
    parent: "Bierwart",
    access: "write",
    uploadLimit: 64 * 1024 * 1024,
    list: "loaded",
    rows,
    uploads: [],
  },
  sort: { column: "name", direction: "ascending" },
  dialog: { kind: "none" },
  conflict: { kind: "none" },
  busy: "enabled",
};

const noChanges: ChangesState = {
  selected: [],
  toolbar: "hidden",
  dialog: { kind: "none" },
};

const changes: ChangesProps = {
  state: noChanges,
  onSelectionChange: fn(),
  onRename: fn(),
  onMove: fn(),
  onDelete: fn(),
  onNameChange: fn(),
  onPickerOpen: fn(),
  onPickerBack: fn(),
  onConflictChoice: fn(),
  onSubmit: fn(),
  onClose: fn(),
};

/** The changes with the state, and the same spies as the story's args. */
function changing(state: ChangesState): ChangesProps {
  return { ...changes, state };
}

const directoryPage = directory.page as Extract<
  FilesState["page"],
  { kind: "directory" }
>;

const meta = preview.meta({
  title: "Features/Files/Files",
  component: FilesView,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: directory,
    onSortChange: fn(),
    onOpenDirectory: fn(),
    onViewFile: fn(),
    onDownloadFile: fn(),
    info: { kind: "closed" },
    onShowInfo: fn(),
    changes,
    onUpload: fn(),
    onReplaceFile: fn(),
    onConflictDecision: fn(),
    onApplyToAllChange: fn(),
    onCreate: fn(),
    onNameChange: fn(),
    onDialogSubmit: fn(),
    onDialogClose: fn(),
  },
});

export const Directory = meta.story({
  play: async ({ args, canvas }) => {
    const [trail] = canvas.getAllByRole("list", { name: "Pfad" });
    await expect(
      within(trail).getByRole("link", { name: "Dateiablage" }),
    ).toHaveAttribute("href", "/app/dateiablage");
    const [size] = canvas.getAllByRole("columnheader", { name: /Größe/ });
    await userEvent.click(size);
    await expect(args.onSortChange).toHaveBeenCalledWith({
      column: "size",
      direction: "ascending",
    });
    const [actions] = canvas.getAllByRole("button", {
      name: "Aktionen für Bierrechnung_Januar.pdf",
    });
    await userEvent.click(actions);
    const menu = within(canvas.getAllByRole("menu")[0] ?? actions);
    await expect(
      menu.getByRole("menuitem", { name: "Im Browser öffnen" }),
    ).toBeVisible();
    await userEvent.click(
      menu.getByRole("menuitem", { name: "Herunterladen" }),
    );
    await expect(args.onDownloadFile).toHaveBeenCalledWith("f-1");
  },
});

export const ReplaceFile = meta.story({
  play: async ({ args, canvas }) => {
    const [actions] = canvas.getAllByRole("button", {
      name: "Aktionen für Bestandsliste_Keller.xlsx",
    });
    await userEvent.click(actions);
    const menu = within(canvas.getAllByRole("menu")[0] ?? actions);
    await userEvent.click(menu.getByRole("menuitem", { name: "Ersetzen …" }));
    await expect(args.onReplaceFile).toHaveBeenCalledWith("f-2");
  },
});

export const WriteActions = meta.story({
  play: async ({ args, canvas }) => {
    const [fileActions] = canvas.getAllByRole("button", {
      name: "Aktionen für Bestandsliste_Keller.xlsx",
    });
    await userEvent.click(fileActions);
    const fileMenu = within(canvas.getAllByRole("menu")[0] ?? fileActions);
    for (const name of [
      "Herunterladen",
      "Umbenennen …",
      "Ersetzen …",
      "Verschieben …",
      "Endgültig löschen …",
    ]) {
      await expect(fileMenu.getByRole("menuitem", { name })).toBeVisible();
    }
    await userEvent.click(
      fileMenu.getByRole("menuitem", { name: "Umbenennen …" }),
    );
    await expect(args.changes.onRename).toHaveBeenCalledWith("f-2");
    const [folderActions] = canvas.getAllByRole("button", {
      name: "Aktionen für Leergut",
    });
    await userEvent.click(folderActions);
    const folderMenu = within(canvas.getAllByRole("menu")[0] ?? folderActions);
    await userEvent.click(
      folderMenu.getByRole("menuitem", { name: "Endgültig löschen …" }),
    );
    await expect(args.changes.onDelete).toHaveBeenCalledWith(["d-2"]);
  },
});

export const Selection = meta.story({
  args: {
    changes: changing({
      selected: ["f-1", "f-3"],
      toolbar: "shown",
      dialog: { kind: "none" },
    }),
  },
  play: async ({ args, canvas }) => {
    await expect(canvas.getAllByText("2 ausgewählt")[0]).toBeVisible();
    const [move] = canvas.getAllByRole("button", { name: "Verschieben …" });
    await userEvent.click(move as HTMLElement);
    await expect(args.changes.onMove).toHaveBeenCalledWith(["f-1", "f-3"]);
    const [remove] = canvas.getAllByRole("button", {
      name: "Endgültig löschen …",
    });
    await userEvent.click(remove as HTMLElement);
    await expect(args.changes.onDelete).toHaveBeenCalledWith(["f-1", "f-3"]);
    const [clear] = canvas.getAllByRole("button", { name: "Auswahl aufheben" });
    await userEvent.click(clear as HTMLElement);
    await expect(args.changes.onSelectionChange).toHaveBeenCalledWith([]);
  },
});

export const OpenDirectory = meta.story({
  play: async ({ args, canvas }) => {
    const [actions] = canvas.getAllByRole("button", {
      name: "Aktionen für Leergut",
    });
    await userEvent.click(actions);
    const [open] = canvas.getAllByRole("menuitem", { name: "Öffnen" });
    await userEvent.click(open);
    await expect(args.onOpenDirectory).toHaveBeenCalledWith("d-2");
  },
});

export const ShowInfo = meta.story({
  play: async ({ args, canvas }) => {
    const [info] = canvas.getAllByRole("button", { name: "Ordnerinfo" });
    await userEvent.click(info);
    await expect(args.onShowInfo).toHaveBeenCalledWith({
      id: "d-2026",
      name: "2026",
      parent: "Bierwart",
    });
    const [actions] = canvas.getAllByRole("button", {
      name: "Aktionen für Leergut",
    });
    await userEvent.click(actions);
    const [item] = canvas.getAllByRole("menuitem", { name: "Ordnerinfo" });
    await userEvent.click(item);
    await expect(args.onShowInfo).toHaveBeenCalledWith({
      id: "d-2",
      name: "Leergut",
      parent: "2026",
    });
  },
});

export const DownloadOnly = meta.story({
  play: async ({ canvas }) => {
    const [actions] = canvas.getAllByRole("button", {
      name: "Aktionen für Bestandsliste_Keller.xlsx",
    });
    await userEvent.click(actions);
    await expect(
      canvas.queryAllByRole("menuitem", { name: "Im Browser öffnen" }),
    ).toEqual([]);
    await expect(
      canvas.getAllByRole("menuitem", { name: "Herunterladen" }),
    ).toHaveLength(1);
  },
});

export const DropFiles = meta.story({
  play: async ({ args, canvas }) => {
    // Fired as the browser does; fireEvent would replace the DataTransfer
    // with an empty one.
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(new File(["%PDF"], "Protokoll.pdf"));
    const [cell] = canvas.getAllByText("Leergut");
    for (const type of ["dragenter", "drop"]) {
      cell.dispatchEvent(
        new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer }),
      );
    }
    await expect(args.onUpload).toHaveBeenCalledWith([
      expect.objectContaining({ name: "Protokoll.pdf" }),
    ]);
  },
});

export const ReadOnly = meta.story({
  args: {
    state: { ...directory, page: { ...directoryPage, access: "read" } },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("button", { name: "Ordnerinfo" })[0],
    ).toBeEnabled();
    const [actions] = canvas.getAllByRole("button", {
      name: "Aktionen für Bestandsliste_Keller.xlsx",
    });
    await userEvent.click(actions);
    await expect(
      canvas.queryAllByRole("menuitem", { name: "Ersetzen …" }),
    ).toEqual([]);
    await userEvent.keyboard("{Escape}");
    for (const control of [
      ...canvas.getAllByRole("button", { name: "Neuer Ordner" }),
      ...canvas.getAllByLabelText("Hochladen"),
    ]) {
      await expect(control).toBeDisabled();
    }
    await expect(
      canvas.getAllByText(
        "Nur Lesezugriff. Hochladen und Ändern ist hier nicht möglich.",
      )[0],
    ).toBeVisible();
  },
});

export const EmptyFolder = meta.story({
  args: {
    state: {
      ...directory,
      page: { ...directoryPage, list: "empty", rows: [] },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Dieser Ordner ist leer")[0],
    ).toBeVisible();
  },
});

export const EmptyReadOnlyFolder = meta.story({
  args: {
    state: {
      ...directory,
      page: { ...directoryPage, access: "read", list: "empty", rows: [] },
    },
  },
});

export const Uploading = meta.story({
  args: {
    state: {
      ...directory,
      page: {
        ...directoryPage,
        uploads: [
          {
            id: "1",
            name: "Protokoll_Convent.pdf",
            status: { kind: "done" },
          },
          {
            id: "2",
            name: "Kassenbericht_WS26.xlsx",
            status: { kind: "sending", fraction: 0.35 },
          },
          {
            id: "3",
            name: "Fotos_Stiftungsfest.zip",
            status: { kind: "sending", fraction: 0 },
          },
        ],
      },
    },
  },
});

export const UploadErrors = meta.story({
  args: {
    state: {
      ...directory,
      page: {
        ...directoryPage,
        uploads: [
          {
            id: "1",
            name: "Bierrechnung_Januar.pdf",
            status: { kind: "failed", problem: "nameTaken" },
          },
          {
            id: "2",
            name: "Video_Kneipe.mov",
            status: { kind: "failed", problem: "tooLarge" },
          },
          {
            id: "3",
            name: "con:fig.txt",
            status: { kind: "failed", problem: "invalidName" },
          },
          {
            id: "4",
            name: "Archiv.zip",
            status: { kind: "failed", problem: "noSpace" },
          },
          {
            id: "5",
            name: "Liste.pdf",
            status: { kind: "failed", problem: "failed" },
          },
          {
            id: "6",
            name: "Bestandsliste_Keller.xlsx",
            status: { kind: "failed", problem: "backup" },
          },
          {
            id: "7",
            name: "Strichliste_Vorlage.pdf",
            status: { kind: "failed", problem: "cancelled" },
          },
        ],
      },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Eine Datei mit diesem Namen gibt es hier schon.")[0],
    ).toBeVisible();
    await expect(
      canvas.getAllByText("Die Datei ist größer als 64 MB.")[0],
    ).toBeVisible();
    await expect(
      canvas.getAllByText(
        "Gerade läuft eine Sicherung. Ersetzen ist danach wieder möglich.",
      )[0],
    ).toBeVisible();
  },
});

export const NameConflict = meta.story({
  parameters: { overlay: true },
  args: {
    state: {
      ...directory,
      conflict: {
        kind: "asking",
        name: "Bierrechnung_Januar.pdf",
        existing: "file",
        applyToAll: "unavailable",
      },
    },
  },
  play: async ({ args, canvasElement }) => {
    const dialog = within(lastDialog(canvasElement));
    await expect(
      dialog.getByRole("heading", {
        name: "„Bierrechnung_Januar.pdf“ gibt es hier schon.",
      }),
    ).toBeVisible();
    await expect(
      dialog.queryAllByRole("checkbox", {
        name: "Für alle weiteren Konflikte übernehmen",
      }),
    ).toEqual([]);
    await userEvent.click(dialog.getByRole("button", { name: "Ersetzen" }));
    await expect(args.onConflictDecision).toHaveBeenCalledWith("replace");
    await userEvent.click(
      dialog.getByRole("button", { name: "Beide behalten" }),
    );
    await expect(args.onConflictDecision).toHaveBeenCalledWith("keepBoth");
    await userEvent.click(dialog.getByRole("button", { name: "Abbrechen" }));
    await expect(args.onConflictDecision).toHaveBeenCalledWith("cancel");
  },
});

export const NameConflicts = meta.story({
  parameters: { overlay: true },
  args: {
    state: {
      ...directory,
      conflict: {
        kind: "asking",
        name: "Bestandsliste_Keller.xlsx",
        existing: "file",
        applyToAll: "off",
      },
    },
  },
  play: async ({ args, canvasElement }) => {
    const dialog = within(lastDialog(canvasElement));
    await userEvent.click(
      dialog.getByRole("checkbox", {
        name: "Für alle weiteren Konflikte übernehmen",
      }),
    );
    await expect(args.onApplyToAllChange).toHaveBeenCalledWith(true);
  },
});

export const NameConflictWithFolder = meta.story({
  parameters: { overlay: true },
  args: {
    state: {
      ...directory,
      conflict: {
        kind: "asking",
        name: "Leergut",
        existing: "directory",
        applyToAll: "on",
      },
    },
  },
  play: async ({ canvasElement }) => {
    const dialog = within(lastDialog(canvasElement));
    await expect(dialog.queryAllByRole("button", { name: "Ersetzen" })).toEqual(
      [],
    );
    await expect(
      dialog.getByRole("checkbox", {
        name: "Für alle weiteren Konflikte übernehmen",
      }),
    ).toBeChecked();
  },
});

export const Roots = meta.story({
  args: {
    state: {
      ...directory,
      page: { kind: "roots", list: "loaded", rows: roots, create: "denied" },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.queryAllByRole("button", { name: "Neue Ablage" }),
    ).toEqual([]);
    await expect(canvas.queryAllByRole("list", { name: "Pfad" })).toEqual([]);
  },
});

export const RootsForManagers = meta.story({
  args: {
    state: {
      ...directory,
      page: { kind: "roots", list: "loaded", rows: roots, create: "allowed" },
    },
  },
  play: async ({ args, canvas }) => {
    const [create] = canvas.getAllByRole("button", { name: "Neue Ablage" });
    await userEvent.click(create);
    await expect(args.onCreate).toHaveBeenCalledTimes(1);
  },
});

export const NoAccess = meta.story({
  args: {
    state: {
      ...directory,
      page: { kind: "roots", list: "empty", rows: [], create: "denied" },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Du hast noch keinen Zugriff auf eine Ablage.")[0],
    ).toBeVisible();
  },
});

export const FirstAblage = meta.story({
  args: {
    state: {
      ...directory,
      page: { kind: "roots", list: "empty", rows: [], create: "allowed" },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("button", { name: "Neue Ablage" }).length,
    ).toBeGreaterThan(0);
  },
});

export const NewFolder = meta.story({
  parameters: { overlay: true },
  args: {
    state: {
      ...directory,
      dialog: { kind: "createDirectory", name: "Belege", problem: "taken" },
    },
  },
  play: async ({ canvasElement }) => {
    const dialog = within(canvasElement.ownerDocument.body);
    await expect(
      dialog.getAllByText("Diesen Namen gibt es hier schon.")[0],
    ).toBeVisible();
  },
});

export const NewAblage = meta.story({
  parameters: { overlay: true },
  args: {
    state: {
      ...directory,
      page: { kind: "roots", list: "loaded", rows: roots, create: "allowed" },
      dialog: { kind: "createRoot", name: "", problem: "none" },
    },
  },
});

export const Loading = meta.story({
  args: { state: { ...directory, page: { kind: "loading" } } },
});

export const Failed = meta.story({
  args: { state: { ...directory, page: { kind: "failed" } } },
});

/**
 * The dialog opened last; the page may hold more than one, so the
 * stories use the one opened last, as the users stories do.
 */
function lastDialog(canvasElement: HTMLElement): HTMLElement {
  const dialog = within(canvasElement.ownerDocument.body)
    .getAllByRole("dialog")
    .at(-1);
  if (dialog === undefined) {
    throw new Error("No dialog is open.");
  }
  return dialog;
}
