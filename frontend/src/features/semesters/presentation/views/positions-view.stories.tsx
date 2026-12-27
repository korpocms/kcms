import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { OrgNameList } from "../../../../design-system/organisms/name-list/org-name-list.tsx";
import { type PositionsState, PositionsView } from "./positions-view";

/** The kind and state sections as the page keeps them, for the stories. */
function positionSections(states: readonly string[] = ["active"]) {
  return [
    {
      kind: "multi" as const,
      id: "kind",
      selectedIds: ["charge", "office"],
      defaultIds: ["charge", "office"],
      isSet: false,
      onUnset: fn(),
      onChange: fn(),
      options: [{ id: "charge" }, { id: "office" }],
    },
    {
      kind: "multi" as const,
      id: "state",
      selectedIds: states,
      defaultIds: ["active"],
      isSet: states.length !== 1,
      onUnset: fn(),
      onChange: chooseStates,
      options: [{ id: "active" }, { id: "archived" }],
    },
  ];
}

const chooseStates = fn();

const loaded: PositionsState = {
  list: {
    kind: "loaded",
    positions: [
      {
        id: "p-1",
        displayName: "Senior",
        abbreviation: "x",
        isCharge: true,
        isArchived: false,
      },
      {
        id: "p-2",
        displayName: "Kassenwart",
        abbreviation: null,
        isCharge: false,
        isArchived: false,
      },
    ],
  },
  filterSections: positionSections(),
  selectedId: undefined,
  detail: { kind: "none" },
  dialog: { kind: "none" },
  notice: "none",
  toast: { kind: "none" },
  busy: "enabled",
};

const existing: PositionsState = {
  ...loaded,
  selectedId: "p-1",
  detail: {
    kind: "existing",
    displayName: "Senior",
    abbreviation: "x",
    isCharge: true,
    isArchived: false,
  },
};

const form = {
  displayName: "Senior",
  abbreviation: "x",
  kind: "charge",
  nameProblem: "none",
  abbreviationProblem: "none",
} as const;

const meta = preview.meta({
  title: "Features/Semesters/Positions",
  component: PositionsView,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: loaded,
    onSelect: fn(),
    onDetailClose: fn(),
    onCreate: fn(),
    onDuplicate: fn(),
    onRename: fn(),
    onDelete: fn(),
    onFilterReset: fn(),
    onArchive: fn(),
    onMove: fn(),
    permissionsSection: () => null,
    onDisplayNameChange: fn(),
    onAbbreviationChange: fn(),
    onChargeChange: fn(),
    onDialogSubmit: fn(),
    onDialogClose: fn(),
  },
});

export const NothingSelected = meta.story({
  play: async ({ args, canvasElement }) => {
    const canvas = topmost(canvasElement);
    await userEvent.click(
      canvas.getAllByRole("button", { name: "Neue Funktion" })[0],
    );
    await expect(args.onCreate).toHaveBeenCalledTimes(1);
    const [filter] = canvas.getAllByRole("button", { name: /^Filter/ });
    await userEvent.click(filter);
    await userEvent.click(
      await within(
        await screen.findByRole("dialog", { name: "Filter" }),
      ).findByRole("button", { name: /^Anzeigen/ }),
    );
    await userEvent.click(
      await screen.findByRole("checkbox", { name: "Archivierte" }),
    );
    await expect(chooseStates).toHaveBeenCalledWith(["active", "archived"]);
  },
});

export const Existing = meta.story({
  args: {
    state: { ...existing, toast: { kind: "shown", key: 1, change: "deleted" } },
  },
  play: async ({ args, canvasElement }) => {
    const canvas = topmost(canvasElement);
    const [edit] = canvas.getAllByRole("button", { name: "Bearbeiten" });
    await userEvent.click(edit);
    await expect(args.onRename).toHaveBeenCalledTimes(1);
    const body = within(canvasElement.ownerDocument.body);
    const choose = async (name: string) => {
      await userEvent.click(
        canvas.getByRole("button", { name: "Aktionen für Senior" }),
      );
      const menu = await body.findByRole("menu", {
        name: "Aktionen für Senior",
      });
      await userEvent.click(within(menu).getByRole("menuitem", { name }));
      await waitFor(() =>
        expect(body.queryByRole("menu")).not.toBeInTheDocument(),
      );
    };
    await choose("Duplizieren");
    await expect(args.onDuplicate).toHaveBeenCalledWith("Senior (Kopie)");
    await choose("Löschen");
    await expect(args.onDelete).toHaveBeenCalledTimes(1);
    await choose("Archivieren");
    await expect(args.onArchive).toHaveBeenCalledTimes(1);
  },
});

export const Archived = meta.story({
  args: {
    state: {
      ...existing,
      filterSections: positionSections(["active", "archived"]),
      list: {
        kind: "loaded",
        positions: [
          ...(loaded.list.kind === "loaded" ? loaded.list.positions : []),
          {
            id: "p-3",
            displayName: "Datenbankwart",
            abbreviation: null,
            isCharge: false,
            isArchived: true,
          },
        ],
      },
      selectedId: "p-3",
      detail: {
        kind: "existing",
        displayName: "Datenbankwart",
        abbreviation: null,
        isCharge: false,
        isArchived: true,
      },
    },
  },
  play: async ({ args, canvasElement }) => {
    const canvas = topmost(canvasElement);
    await expect(
      within(canvasElement).getAllByText("Archiviert").length,
    ).toBeGreaterThan(0);
    await expect(
      canvas.queryAllByRole("button", { name: "Bearbeiten" }),
    ).toHaveLength(0);
    const [restore] = canvas.getAllByRole("button", {
      name: "Wiederherstellen",
    });
    await userEvent.click(restore);
    await expect(args.onArchive).toHaveBeenCalledTimes(1);
  },
});

export const Create = meta.story({
  args: {
    state: {
      ...loaded,
      notice: "refused",
      dialog: {
        kind: "create",
        form: {
          displayName: "",
          abbreviation: "",
          kind: "charge",
          nameProblem: "invalid",
          abbreviationProblem: "invalid",
        },
      },
    },
  },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    // The dialog of the dark copy opened last, so only it takes input.
    const dialog = within(
      body
        .getAllByRole("dialog", { name: "Neue Funktion" })
        .at(-1) as HTMLElement,
    );
    await expect(dialog.getByText("Bitte gib ein Kürzel an.")).toBeVisible();
    await userEvent.click(dialog.getByRole("checkbox", { name: /Charge/ }));
    await expect(args.onChargeChange).toHaveBeenCalledWith(false);
  },
});

export const CreateOffice = meta.story({
  args: {
    state: {
      ...loaded,
      dialog: {
        kind: "create",
        form: { ...form, displayName: "Kassenwart", kind: "office" },
      },
    },
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(
      body.queryAllByRole("textbox", { name: /Kürzel/ }),
    ).toHaveLength(0);
  },
});

export const Duplicate = meta.story({
  args: {
    state: {
      ...existing,
      dialog: {
        kind: "duplicate",
        form: { ...form, displayName: "Senior (Kopie)" },
      },
    },
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const dialog = within(
      body
        .getAllByRole("dialog", { name: "Funktion duplizieren" })
        .at(-1) as HTMLElement,
    );
    await expect(dialog.getAllByRole("textbox")).toHaveLength(1);
    await expect(dialog.getByRole("textbox")).toHaveValue("Senior (Kopie)");
    await expect(dialog.queryAllByRole("checkbox")).toHaveLength(0);
  },
});

export const Rename = meta.story({
  args: {
    state: {
      ...existing,
      busy: "pending",
      notice: "start-taken",
      dialog: { kind: "rename", form },
    },
  },
});

export const ConfirmDelete = meta.story({
  args: {
    state: {
      ...existing,
      busy: "pending",
      dialog: { kind: "delete", name: "Senior" },
    },
  },
  play: async ({ canvasElement }) => {
    // The confirmation is an alert dialog over the record panel.
    const body = within(canvasElement.ownerDocument.body);
    const confirm = within(
      body.getAllByRole("alertdialog").at(-1) ?? document.body,
    );
    // Pending, it stays focusable but cannot be pressed again.
    await expect(
      confirm.getByRole("button", { name: "Löschen" }),
    ).toHaveAttribute("aria-disabled", "true");
  },
});

export const ChangeFailed = meta.story({
  args: {
    state: {
      ...existing,
      notice: "failed",
      toast: { kind: "shown", key: 2, change: "removed" },
    },
  },
});

export const Empty = meta.story({
  args: { state: { ...loaded, list: { kind: "empty" } } },
});

export const Loading = meta.story({
  args: { state: { ...loaded, list: { kind: "loading" } } },
});

export const Failed = meta.story({
  args: { state: { ...loaded, list: { kind: "failed" } } },
});

export const WithPermissionsSection = meta.story({
  args: {
    state: existing,
    permissionsSection: (description: string) => (
      <OrgNameList
        title="Zusätzliche Rechte"
        description={description}
        items={[{ name: "Mitglieder ansehen" }]}
        emptyText="Keine zusätzlichen Rechte."
      />
    ),
  },
  play: async ({ canvasElement }) => {
    const canvas = topmost(canvasElement);
    const lists = canvas.getAllByRole("list", { name: "Zusätzliche Rechte" });
    for (const list of lists) {
      await expect(list).toHaveTextContent("Mitglieder ansehen");
    }
  },
});

/**
 * The side panel opens outside the story canvas, once per theme; only the
 * dialog opened last takes input. Without one, the whole page.
 */
function topmost(canvasElement: HTMLElement): ReturnType<typeof within> {
  const body = canvasElement.ownerDocument.body;
  return within(within(body).queryAllByRole("dialog").at(-1) ?? body);
}
