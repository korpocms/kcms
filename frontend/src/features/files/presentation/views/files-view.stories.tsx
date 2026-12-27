import { expect, fn, screen, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import type { ChangesProps, ChangesState } from "./entry-changes";
import {
  type FileRowItem,
  type FilesState,
  FilesView,
  type FormatSection,
  type FoundRowItem,
} from "./files-view";

/** The sort menu as the query search builds it, for the stories. */
function sortSection(
  ids: readonly string[],
  selectedId = ids[0] ?? "",
  onSelect: (id: string) => void = () => {},
) {
  return {
    kind: "sort" as const,
    id: "sort" as const,
    selectedId,
    defaultId: ids[0] ?? "",
    isSet: selectedId !== (ids[0] ?? ""),
    onUnset: fn(),
    options: [
      ...ids.map((option) => ({
        id: option,
        direction: "asc" as const,
        onSelect: () => onSelect(option),
      })),
      ...(ids.includes(selectedId)
        ? []
        : [
            {
              id: selectedId,
              direction: "asc" as const,
              onSelect: () => {},
            },
          ]),
    ],
    direction: "asc" as const,
    onDirection: fn(),
  };
}

const onSortChoice = fn();

const SEARCH_SORTS = [
  "name",
  "changed",
  "changed-by",
  "by",
  "size",
  "uploaded",
];

const FORMAT_IDS = [
  "image",
  "document",
  "spreadsheet",
  "presentation",
  "pdf",
  "audio",
  "video",
  "archive",
];

const onFormatChange = fn();

/**
 * The format section with the chosen IDs, as the query search builds it,
 * with the query's spellings as labels, which the view replaces.
 */
function formatSection(
  selectedIds: readonly string[],
  custom?: string,
): FormatSection {
  return {
    kind: "multi",
    id: "format",
    selectedIds,
    defaultIds: FORMAT_IDS,
    options: [
      ...FORMAT_IDS.map((id) => ({ id, label: id })),
      ...(custom === undefined ? [] : [{ id: "custom", label: custom }]),
    ],
    onChange: onFormatChange,
  };
}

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
  search: {
    query: "",
    marks: [],
    problems: [],
    completions: [],
  },
  suggestions: [],
  results: { kind: "none" },
  filter: {
    sections: [formatSection(FORMAT_IDS)],
    sortSection: sortSection(["name", "changed", "changed-by", "size"]),
    dateSections: [],
  },
  dialog: { kind: "none" },
  conflict: { kind: "none" },
  busy: "enabled",
};

const found: readonly FoundRowItem[] = [
  {
    kind: "directory",
    id: "d-9",
    name: "Protokolle",
    updatedAt: "2026-03-01T18:00:00Z",
    updatedBy: "Anna Schulz",
    highlights: [[0, 9]],
    isGuess: false,
    location: "Bierwart / 2026",
    hasFolder: true,
  },
  {
    kind: "file",
    id: "f-9",
    name: "Protokoll_Kellerinventur.pdf",
    updatedAt: "2026-11-20T19:30:00Z",
    updatedBy: "Jonas Keller",
    size: 92_160,
    isViewable: true,
    highlights: [[0, 9]],
    isGuess: false,
    location: "Bierwart / 2026 / Protokolle",
    hasFolder: true,
  },
];

/** The directory while searching for the query, with the results. */
function searching(
  query: string,
  results: FilesState["results"],
  search: Partial<FilesState["search"]> = {},
): FilesState {
  return {
    ...directory,
    search: { ...directory.search, query, ...search },
    results,
    filter: {
      ...directory.filter,
      sortSection: sortSection(SEARCH_SORTS, "name", onSortChoice),
    },
  };
}

const noChanges: ChangesState = {
  selected: [],
  isSelecting: false,
  dialog: { kind: "none" },
};

const changes: ChangesProps = {
  state: noChanges,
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
    onQueryChange: fn(),
    onQueryCommit: fn(),
    onFilterReset: fn(),
    onLoadMore: fn(),
    onShowInFolder: fn(),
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
    await expect(canvas.queryAllByRole("checkbox")).toEqual([]);
    const [start] = canvas.getAllByRole("button", { name: "Auswählen" });
    await userEvent.click(start as HTMLElement);
    await expect(args.changes.onStartSelecting).toHaveBeenCalled();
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
      "Löschen",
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
      folderMenu.getByRole("menuitem", { name: "Löschen" }),
    );
    await expect(args.changes.onDelete).toHaveBeenCalledWith(["d-2"]);
  },
});

export const Selection = meta.story({
  args: {
    changes: changing({
      selected: ["f-1", "f-3"],
      isSelecting: true,
      dialog: { kind: "none" },
    }),
  },
  play: async ({ args, canvas }) => {
    await expect(canvas.getAllByText("2 ausgewählt")[0]).toBeVisible();
    const [move] = canvas.getAllByRole("button", { name: "Verschieben …" });
    await userEvent.click(move as HTMLElement);
    await expect(args.changes.onMove).toHaveBeenCalledWith(["f-1", "f-3"]);
    const [remove] = canvas.getAllByRole("button", {
      name: "Löschen",
    });
    await userEvent.click(remove as HTMLElement);
    await expect(args.changes.onDelete).toHaveBeenCalledWith(["f-1", "f-3"]);
    const [done] = canvas.getAllByRole("button", { name: "Fertig" });
    await userEvent.click(done as HTMLElement);
    await expect(args.changes.onStopSelecting).toHaveBeenCalled();
  },
});

/** After "Auswählen", before anything is selected. */
export const Selecting = meta.story({
  args: {
    changes: changing({
      selected: [],
      isSelecting: true,
      dialog: { kind: "none" },
    }),
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Noch nichts ausgewählt")[0],
    ).toBeVisible();
    await expect(canvas.getAllByRole("checkbox")).not.toHaveLength(0);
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
    for (const name of ["Neuer Ordner", "Hochladen", "Auswählen"]) {
      await expect(canvas.queryAllByRole("button", { name })).toEqual([]);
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
    for (const button of canvas.getAllByRole("button", { name: "Auswählen" })) {
      await expect(button).toBeDisabled();
    }
  },
});

/** Selecting after the last entries were moved away: "Fertig" stays. */
export const SelectingEmptiedFolder = meta.story({
  args: {
    state: {
      ...directory,
      page: { ...directoryPage, list: "empty", rows: [] },
    },
    changes: changing({
      selected: [],
      isSelecting: true,
      dialog: { kind: "none" },
    }),
  },
  play: async ({ args, canvas }) => {
    const [done] = canvas.getAllByRole("button", { name: "Fertig" });
    await userEvent.click(done as HTMLElement);
    await expect(args.changes.onStopSelecting).toHaveBeenCalled();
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

export const SearchField = meta.story({
  play: async ({ args, canvas }) => {
    const [field] = canvas.getAllByRole("combobox", {
      name: "Dateien durchsuchen",
    });
    await userEvent.type(field as HTMLElement, "P");
    await expect(args.onQueryChange).toHaveBeenCalledWith("P");
  },
});

export const SearchResults = meta.story({
  args: {
    state: searching("Protokoll", {
      kind: "loaded",
      rows: found,
      guesses: "none",
      more: "available",
    }),
  },
  play: async ({ args, canvas }) => {
    const [table] = canvas.getAllByRole("grid", { name: "Suchergebnisse" });
    const results = within(table as HTMLElement);
    await expect(
      results.getByText("Bierwart / 2026 / Protokolle"),
    ).toBeVisible();
    await expect(results.getAllByText("Protokoll")[0]?.tagName).toBe("MARK");
    await expect(canvas.queryAllByText("Hochladen")).toEqual([]);
    const [file] = results.getAllByRole("row", {
      name: /Protokoll_Kellerinventur/,
    });
    await userEvent.click(file as HTMLElement);
    await expect(args.onViewFile).toHaveBeenCalledWith("f-9");
    const [actions] = canvas.getAllByRole("button", {
      name: "Aktionen für Protokolle",
    });
    await userEvent.click(actions as HTMLElement);
    const menu = within(canvas.getAllByRole("menu")[0] ?? actions);
    await expect(menu.queryByRole("menuitem", { name: "Ordnerinfo" })).toBe(
      null,
    );
    await userEvent.click(
      menu.getByRole("menuitem", { name: "Im Ordner zeigen" }),
    );
    await expect(args.onShowInFolder).toHaveBeenCalledWith("d-9");
    const [more] = canvas.getAllByRole("button", { name: "Weitere laden" });
    await userEvent.click(more as HTMLElement);
    await expect(args.onLoadMore).toHaveBeenCalled();
  },
});

export const SearchGuesses = meta.story({
  args: {
    state: searching("Haushlt", {
      kind: "loaded",
      rows: [
        {
          kind: "file",
          id: "f-7",
          name: "Haushaltsplan_2026.pdf",
          updatedAt: "2026-10-02T09:15:00Z",
          updatedBy: "Anna Schulz",
          size: 48_640,
          isViewable: true,
          highlights: [[0, 8]],
          isGuess: true,
          location: "Kasse / 2026",
          hasFolder: true,
        },
      ],
      guesses: "some",
      more: "none",
    }),
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Ähnlich geschrieben oder gesprochen")[0],
    ).toBeVisible();
    const [table] = canvas.getAllByRole("grid", { name: "Suchergebnisse" });
    await expect(
      within(table as HTMLElement).getByText("Haushalt").tagName,
    ).toBe("MARK");
  },
});

export const SearchRoots = meta.story({
  args: {
    state: {
      ...searching("Protokoll", {
        kind: "loaded",
        rows: found,
        guesses: "none",
        more: "none",
      }),
      page: { kind: "roots", list: "loaded", rows: roots, create: "denied" },
      search: {
        query: "Protokoll",
        marks: [],
        problems: [],
        completions: [],
      },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.queryAllByRole("button", { name: "Weitere laden" }),
    ).toEqual([]);
  },
});

export const SearchLoading = meta.story({
  args: { state: searching("Protokoll", { kind: "loading" }) },
});

export const SearchFailed = meta.story({
  args: { state: searching("Protokoll", { kind: "failed" }) },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText(
        "Die Suche hat nicht geklappt. Bitte versuche es erneut.",
      )[0],
    ).toBeVisible();
  },
});

/**
 * Nothing found while a format applies: the search bar says so and
 * offers the filter's reset.
 */
export const NothingFound = meta.story({
  args: {
    state: {
      ...searching("Quittung", { kind: "nothing-found" }),
      filter: { ...directory.filter, sections: [formatSection(["pdf"])] },
    },
  },
  play: async ({ args, canvas }) => {
    await expect(
      canvas.getAllByText("Keine Dateien oder Ordner gefunden.")[0],
    ).toBeVisible();
    await expect(
      canvas.queryAllByRole("grid", { name: "Suchergebnisse" }),
    ).toEqual([]);
    const [reset] = canvas.getAllByRole("button", {
      name: "Filter zurücksetzen",
    });
    await userEvent.click(reset as HTMLElement);
    await expect(args.onFilterReset).toHaveBeenCalled();
  },
});

export const LoadMoreFailed = meta.story({
  args: {
    state: searching("Protokoll", {
      kind: "loaded",
      rows: found,
      guesses: "none",
      more: "failed",
    }),
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Weitere Treffer konnten nicht geladen werden.")[0],
    ).toBeVisible();
  },
});

/**
 * A keyword the Dateiablage does not have: a red tag that does not
 * apply, while the rest still searches; the tag offers its filters.
 */
export const PartNotApplied = meta.story({
  args: {
    state: searching(
      "",
      { kind: "loaded", rows: found, guesses: "none", more: "none" },
      {
        problems: [
          {
            id: "0-notAllowedInView",
            part: "status:Fux",
            code: "notAllowedInView",
            keyword: "status",
            value: "Fux",
            offers: "keywords",
            fixes: [
              { id: "format:", label: "format:", onSelect: fn() },
              { id: "von:", label: "von:", onSelect: fn() },
              { id: "geändert-von:", label: "geändert-von:", onSelect: fn() },
              { id: "ordner:", label: "ordner:", onSelect: fn() },
              { id: "sort:", label: "sort:", onSelect: fn() },
            ],
            onRemove: fn(),
          },
        ],
        completions: [],
      },
    ),
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("button", {
        name: "status:Fux entfernen, wird nicht angewendet",
      }).length,
    ).toBeGreaterThan(0);
  },
});

export const FilterMenu = meta.story({
  args: {
    state: searching("Protokoll", {
      kind: "loaded",
      rows: found,
      guesses: "none",
      more: "none",
    }),
  },
  play: async ({ canvas }) => {
    const [filter] = canvas.getAllByRole("button", { name: /^Filter/ });
    await userEvent.click(filter as HTMLElement);
    const menu = within(await screen.findByRole("dialog", { name: "Filter" }));
    await userEvent.click(menu.getByRole("button", { name: /^Format/ }));
    await userEvent.click(
      await menu.findByRole("checkbox", { name: "Dokumente" }),
    );
    await expect(onFormatChange).toHaveBeenLastCalledWith(
      FORMAT_IDS.filter((id) => id !== "document"),
    );
    await userEvent.click(menu.getByRole("button", { name: "Filter" }));
    await userEvent.click(
      await menu.findByRole("button", { name: /^Sortierung/ }),
    );
    await userEvent.click(
      await menu.findByRole("radio", { name: "Zuletzt geändert" }),
    );
    await expect(onSortChoice).toHaveBeenCalledWith("changed");
    await userEvent.keyboard("{Escape}");
  },
});

/** A format filter shows as a tag, which changes or removes it. */
export const FormatTag = meta.story({
  args: {
    state: {
      ...searching("Protokoll", {
        kind: "loaded",
        rows: found,
        guesses: "none",
        more: "none",
      }),
      filter: {
        ...directory.filter,
        sections: [formatSection(["pdf", "image"])],
      },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("button", {
        name: "Format: 2 ausgewählt, Format ändern",
      }),
    ).not.toHaveLength(0);
    const [remove] = canvas.getAllByRole("button", {
      name: "Filter Format entfernen",
    });
    await userEvent.click(remove as HTMLElement);
    await expect(onFormatChange).toHaveBeenLastCalledWith(FORMAT_IDS);
  },
});

/** Typing suggests the formats that match, to filter by as a tag. */
export const SuggestsFormats = meta.story({
  args: {
    state: {
      ...directory,
      search: { ...directory.search, query: "pd" },
      suggestions: [
        {
          id: "format-pdf",
          label: "pdf",
          formatId: "pdf",
          keyword: "format",
          onSelect: fn(),
        },
      ],
    },
  },
  play: async ({ args, canvas }) => {
    const [field] = canvas.getAllByRole("combobox", {
      name: "Dateien durchsuchen",
    });
    await userEvent.click(field as HTMLElement);
    const [option] = await canvas.findAllByRole("option", { name: /PDF/ });
    await userEvent.click(option as HTMLElement);
    await expect(args.state.suggestions[0]?.onSelect).toHaveBeenCalled();
  },
});

export const CustomFilter = meta.story({
  args: {
    state: {
      ...searching("Protokoll sort:name-ab", {
        kind: "loaded",
        rows: found,
        guesses: "none",
        more: "none",
      }),
      filter: {
        sections: [formatSection(["custom"], "-pdf")],
        sortSection: sortSection(SEARCH_SORTS, "custom"),
        dateSections: [],
      },
    },
  },
  play: async ({ canvas }) => {
    const [filter] = canvas.getAllByRole("button", { name: "Filter (1)" });
    await userEvent.click(filter as HTMLElement);
    const menu = within(await screen.findByRole("dialog", { name: "Filter" }));
    await userEvent.click(menu.getByRole("button", { name: /^Format/ }));
    await expect(
      await menu.findByRole("checkbox", { name: "-pdf" }),
    ).toBeChecked();
    await userEvent.click(menu.getByRole("button", { name: "Filter" }));
    await userEvent.click(
      await menu.findByRole("button", { name: /^Sortierung/ }),
    );
    await expect(
      await menu.findByRole("radio", { name: "Benutzerdefiniert" }),
    ).toBeChecked();
    await userEvent.keyboard("{Escape}");
  },
});
