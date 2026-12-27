import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type DirectoryInfoState,
  DirectoryInfoPanel,
  type GrantItem,
} from "./directory-info-panel";

const bierwart: GrantItem = {
  ref: "semesters.position:bierwart",
  group: { kind: "known", name: "Bierwart", groupKind: "Funktion" },
  level: "write",
};

const kassenwart: GrantItem = {
  ref: "semesters.position:kassenwart",
  group: { kind: "known", name: "Kassenwart", groupKind: "Funktion" },
  level: "read",
};

const loaded: Extract<DirectoryInfoState["content"], { kind: "loaded" }> = {
  kind: "loaded",
  grants: [bierwart, kassenwart],
  edit: "denied",
  files: 6,
  directories: 2,
  size: 734_208,
  createdAt: "2026-01-02T10:00:00Z",
  createdBy: "Lukas Brandt",
  updatedAt: "2026-11-18T20:15:00Z",
  updatedBy: "Jonas Keller",
};

const reader: DirectoryInfoState = {
  id: "directory-2026",
  name: "2026",
  location: { kind: "directory", parent: "Bierwart" },
  content: loaded,
  editor: { kind: "closed" },
};

const editor: Extract<DirectoryInfoState["editor"], { kind: "open" }> = {
  kind: "open",
  grants: [bierwart, kassenwart],
  query: "",
  results: {
    kind: "loaded",
    options: [
      {
        ref: "semesters.position:bierwart",
        name: "Bierwart",
        kind: "Funktion",
      },
      { ref: "members.status:bursch", name: "Bursch", kind: "Status" },
      { ref: "semesters.position:senior", name: "Senior", kind: "Funktion" },
    ],
  },
  problem: "none",
  busy: "enabled",
};

/**
 * The panel in front: a story renders once per theme, and only the last
 * one takes input.
 */
function lastDialog(canvasElement: HTMLElement) {
  const dialog = within(canvasElement.ownerDocument.body)
    .getAllByRole("dialog")
    .at(-1);
  if (dialog === undefined) {
    throw new Error("The panel is open.");
  }
  return within(dialog);
}

const meta = preview.meta({
  title: "Features/Files/DirectoryInfoPanel",
  component: DirectoryInfoPanel,
  parameters: {
    layout: "fullscreen",
    overlay: true,
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: reader,
    onClose: fn(),
    onEdit: fn(),
    onEditorClose: fn(),
    onSave: fn(),
    onLevelChange: fn(),
    onRemove: fn(),
    onAdd: fn(),
    onQueryChange: fn(),
  },
});

export const Reader = meta.story({
  play: async ({ args, canvasElement }) => {
    const panel = lastDialog(canvasElement);
    await expect(panel.getByRole("heading", { name: "2026" })).toBeVisible();
    await expect(panel.getByText("Ordner in Bierwart")).toBeVisible();
    await expect(panel.getByText("Funktion · Schreiben")).toBeVisible();
    await expect(panel.getByText("6 Dateien, 2 Ordner · 717 KB")).toBeVisible();
    await expect(
      panel.getByText(/Wer hier liest, muss auch „Bierwart“ lesen dürfen\./),
    ).toBeVisible();
    await expect(
      panel.queryByRole("button", { name: "Bearbeiten" }),
    ).toBeNull();
    await userEvent.click(panel.getByRole("button", { name: "Schließen" }));
    await expect(args.onClose).toHaveBeenCalled();
  },
});

export const Editor = meta.story({
  args: {
    state: {
      ...reader,
      content: {
        ...loaded,
        edit: "allowed",
        grants: [
          bierwart,
          {
            ...kassenwart,
            group: {
              kind: "archived",
              name: "Kassenwart",
              groupKind: "Funktion",
            },
          },
          {
            ref: "members.status:gone",
            group: { kind: "stale" },
            level: "read",
          },
        ],
      },
    },
  },
  play: async ({ args, canvasElement }) => {
    const panel = lastDialog(canvasElement);
    await expect(panel.getByText("Gelöschte Gruppe")).toBeVisible();
    await expect(
      panel.getByText("Funktion · archiviert · Lesen"),
    ).toBeVisible();
    await userEvent.click(panel.getByRole("button", { name: "Bearbeiten" }));
    await expect(args.onEdit).toHaveBeenCalled();
  },
});

export const Root = meta.story({
  args: {
    state: {
      ...reader,
      name: "Bierwart",
      location: { kind: "root" },
      content: { ...loaded, grants: [], files: 1, directories: 0, size: 512 },
    },
  },
  play: async ({ canvasElement }) => {
    const panel = lastDialog(canvasElement);
    await expect(panel.getByText("Ablage")).toBeVisible();
    await expect(
      panel.getByText("Noch hat keine Funktion und kein Status Zugriff."),
    ).toBeVisible();
    await expect(panel.getByText("1 Datei, 0 Ordner · 512 B")).toBeVisible();
  },
});

export const Loading = meta.story({
  args: { state: { ...reader, content: { kind: "loading" } } },
});

export const Failed = meta.story({
  args: { state: { ...reader, content: { kind: "failed" } } },
  play: async ({ canvasElement }) => {
    const panel = lastDialog(canvasElement);
    await expect(
      panel.getByText("Die Ordnerinfo konnte nicht geladen werden."),
    ).toBeVisible();
  },
});

export const EditAccess = meta.story({
  args: { state: { ...reader, editor } },
  play: async ({ args, canvasElement }) => {
    const panel = lastDialog(canvasElement);
    await expect(
      panel.getByRole("heading", { name: "Zugriff auf 2026" }),
    ).toBeVisible();
    await expect(
      panel.queryAllByRole("button", { name: "Hinzufügen" }),
    ).toHaveLength(2);
    const [add] = panel.getAllByRole("button", { name: "Hinzufügen" });
    if (add !== undefined) {
      await userEvent.click(add);
    }
    await expect(args.onAdd).toHaveBeenCalledWith("members.status:bursch");
    await userEvent.click(
      panel.getByRole("button", { name: "Zugriff von Kassenwart ändern" }),
    );
    await userEvent.click(
      within(canvasElement.ownerDocument.body)
        .getAllByRole("menuitem", { name: "Schreiben" })
        .at(-1) ?? canvasElement,
    );
    await expect(args.onLevelChange).toHaveBeenCalledWith(
      "semesters.position:kassenwart",
      "write",
    );
    await userEvent.type(
      panel.getByRole("searchbox", { name: "Funktion oder Status suchen" }),
      "S",
    );
    await expect(args.onQueryChange).toHaveBeenCalledWith("S");
    await userEvent.click(panel.getByRole("button", { name: "Speichern" }));
    await expect(args.onSave).toHaveBeenCalled();
  },
});

export const EditAccessRefused = meta.story({
  args: {
    state: {
      ...reader,
      editor: {
        ...editor,
        problem: "unknownGroup",
        results: { kind: "loading" },
      },
    },
  },
  play: async ({ canvasElement }) => {
    const panel = lastDialog(canvasElement);
    await expect(
      panel.getByText(
        "Eine Funktion oder ein Status existiert nicht mehr. Bitte entferne sie.",
      ),
    ).toBeVisible();
  },
});
