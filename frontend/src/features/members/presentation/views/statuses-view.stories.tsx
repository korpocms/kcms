import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { type StatusesState, StatusesView } from "./statuses-view";

const loaded: StatusesState = {
  list: {
    kind: "loaded",
    statuses: [
      { id: "s-1", displayName: "Fux", isMember: true },
      { id: "s-2", displayName: "Ausgetreten", isMember: false },
    ],
  },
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

const openPermissions = fn();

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
    onEdit: fn(),
    onDelete: fn(),
    onDisplayNameChange: fn(),
    onIsMemberChange: fn(),
    onMove: fn(),
    permissions: { kind: "hidden" },
    onDialogSubmit: fn(),
    onDialogClose: fn(),
  },
});

export const NothingSelected = meta.story({
  play: async ({ args, canvas }) => {
    await expect(
      canvas.queryAllByRole("button", { name: /^Aktionen für/ }),
    ).toHaveLength(0);
    const [create] = canvas.getAllByRole("button", { name: "Status anlegen" });
    await userEvent.click(create as HTMLElement);
    await expect(args.onCreate).toHaveBeenCalledTimes(1);
  },
});

export const Existing = meta.story({
  args: { state: { ...fux, toast: { kind: "saved", key: 1 } } },
  play: async ({ args, canvas }) => {
    const [edit] = canvas.getAllByRole("button", { name: "Bearbeiten" });
    await userEvent.click(edit as HTMLElement);
    await expect(args.onEdit).toHaveBeenCalledTimes(1);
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

export const WithPermissions = meta.story({
  args: { permissions: { kind: "offered", onOpen: openPermissions } },
  play: async ({ canvas }) => {
    const [actions] = canvas.getAllByRole("button", {
      name: "Aktionen für Fux",
    });
    await userEvent.click(actions as HTMLElement);
    const menu = await screen.findByRole("menu");
    await userEvent.click(
      within(menu).getByRole("menuitem", { name: "Rechte" }),
    );
    await expect(openPermissions).toHaveBeenCalledWith("s-1");
    await waitFor(() =>
      expect(screen.queryByRole("menu")).not.toBeInTheDocument(),
    );
  },
});
