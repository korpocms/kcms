import { expect, fn, screen, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { OrgNameList } from "../../../../design-system/organisms/name-list/org-name-list.tsx";
import { type StatusesState, StatusesView } from "./statuses-view";

const loaded: StatusesState = {
  list: {
    kind: "loaded",
    statuses: [
      { id: "s-1", displayName: "Fux", isMember: true },
      { id: "s-2", displayName: "Ausgetreten", isMember: false },
    ],
  },
  filter: { membership: "all" },
  selectedId: undefined,
  detail: { kind: "none" },
  dialog: { kind: "none" },
  notice: "none",
  toast: { kind: "none" },
  busy: "enabled",
};

const fux: StatusesState = {
  ...loaded,
  selectedId: "s-1",
  detail: { kind: "existing", displayName: "Fux", isMember: true },
};

const form = {
  displayName: "Fux",
  isMember: "yes",
  nameProblem: "none",
} as const;

const meta = preview.meta({
  title: "Features/Members/Statuses",
  component: StatusesView,
  parameters: {
    layout: "fullscreen",
    overlay: true,
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: loaded,
    navigation: null,
    onSelect: fn(),
    onCreate: fn(),
    onDuplicate: fn(),
    onEdit: fn(),
    onDelete: fn(),
    onDisplayNameChange: fn(),
    onIsMemberChange: fn(),
    onFilterChange: fn(),
    onMove: fn(),
    permissionsSection: () => null,
    onDialogSubmit: fn(),
    onDialogClose: fn(),
  },
});

export const NothingSelected = meta.story({
  play: async ({ args, canvas }) => {
    const [create] = canvas.getAllByRole("button", { name: "Status anlegen" });
    await userEvent.click(create as HTMLElement);
    await expect(args.onCreate).toHaveBeenCalledTimes(1);
    const [filter] = canvas.getAllByRole("button", { name: "Filtern" });
    await userEvent.click(filter as HTMLElement);
    await userEvent.click(
      await screen.findByRole("menuitemradio", {
        name: "Zählt nicht als Mitglied",
      }),
    );
    await expect(args.onFilterChange).toHaveBeenCalledWith({
      membership: "not-member",
    });
  },
});

export const Existing = meta.story({
  args: { state: { ...fux, toast: { kind: "saved", key: 1 } } },
  play: async ({ args, canvas }) => {
    const [edit] = canvas.getAllByRole("button", { name: "Bearbeiten" });
    await userEvent.click(edit as HTMLElement);
    await expect(args.onEdit).toHaveBeenCalledTimes(1);
    const [duplicate] = canvas.getAllByRole("button", { name: "Duplizieren" });
    await userEvent.click(duplicate as HTMLElement);
    await expect(args.onDuplicate).toHaveBeenCalledWith("Fux (Kopie)");
  },
});

export const EditDialog = meta.story({
  args: { state: { ...fux, dialog: { kind: "edit", form } } },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    // Each theme copy holds a dialog; only the topmost one takes input.
    const remove = body.getAllByRole("button", { name: "Löschen" }).at(-1);
    await userEvent.click(remove as HTMLElement);
    await expect(args.onDelete).toHaveBeenCalledTimes(1);
  },
});

export const NewWithProblems = meta.story({
  args: {
    state: {
      ...loaded,
      notice: "refused",
      busy: "pending",
      dialog: {
        kind: "create",
        form: {
          ...form,
          displayName: "",
          isMember: "no",
          nameProblem: "invalid",
        },
      },
    },
  },
});

export const DeleteConfirm = meta.story({
  args: { state: { ...fux, dialog: { kind: "delete", name: "Fux" } } },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const [confirm] = body.getAllByRole("button", { name: "Löschen" });
    await userEvent.click(confirm as HTMLElement);
    await expect(args.onDialogSubmit).toHaveBeenCalledTimes(1);
  },
});

export const Deleted = meta.story({
  args: {
    state: { ...loaded, notice: "none", toast: { kind: "deleted", key: 1 } },
  },
});

export const Empty = meta.story({
  args: { state: { ...loaded, list: { kind: "empty" } } },
});

export const Loading = meta.story({
  args: {
    state: { ...loaded, list: { kind: "loading" }, notice: "failed" },
  },
});

export const Failed = meta.story({
  args: { state: { ...loaded, list: { kind: "failed" } } },
});

export const Duplicate = meta.story({
  args: {
    state: {
      ...fux,
      dialog: {
        kind: "duplicate",
        form: { ...form, displayName: "Fux (Kopie)" },
      },
    },
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const dialog = within(
      body
        .getAllByRole("dialog", { name: "Status duplizieren" })
        .at(-1) as HTMLElement,
    );
    await expect(dialog.getByRole("textbox")).toHaveValue("Fux (Kopie)");
    await expect(dialog.queryAllByRole("combobox")).toHaveLength(0);
    await expect(
      dialog.queryAllByRole("button", { name: /Mitglied/ }),
    ).toHaveLength(0);
  },
});

export const WithPermissionsSection = meta.story({
  args: {
    state: fux,
    permissionsSection: (description: string) => (
      <OrgNameList
        title="Zusätzliche Rechte"
        description={description}
        items={[{ name: "Mitglieder ansehen" }]}
        emptyText="Keine zusätzlichen Rechte."
      />
    ),
  },
  play: async ({ canvas }) => {
    const lists = canvas.getAllByRole("list", { name: "Zusätzliche Rechte" });
    for (const list of lists) {
      await expect(list).toHaveTextContent("Mitglieder ansehen");
    }
  },
});
