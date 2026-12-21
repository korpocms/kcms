import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { type PositionsState, PositionsView } from "./positions-view";

const loaded: PositionsState = {
  list: {
    kind: "loaded",
    positions: [
      { id: "p-1", displayName: "Senior" },
      { id: "p-2", displayName: "Kassenwart" },
    ],
  },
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
  detail: { kind: "existing", displayName: "Senior" },
};

const form = {
  displayName: "Senior",
  nameProblem: "none",
} as const;

const openPermissions = fn();

const meta = preview.meta({
  title: "Features/Semesters/Positions",
  component: PositionsView,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: loaded,
    navigation: null,
    onSelect: fn(),
    onCreate: fn(),
    onRename: fn(),
    onDelete: fn(),
    onMove: fn(),
    permissions: { kind: "hidden" },
    onDisplayNameChange: fn(),
    onDialogSubmit: fn(),
    onDialogClose: fn(),
  },
});

export const NothingSelected = meta.story({
  play: async ({ args, canvas }) => {
    await expect(
      canvas.queryAllByRole("button", { name: /^Aktionen für/ }),
    ).toHaveLength(0);
    await userEvent.click(
      canvas.getAllByRole("button", { name: "Neue Charge oder neues Amt" })[0],
    );
    await expect(args.onCreate).toHaveBeenCalledTimes(1);
  },
});

export const Existing = meta.story({
  args: {
    state: { ...existing, toast: { kind: "shown", key: 1, change: "deleted" } },
  },
  play: async ({ args, canvas }) => {
    const [edit] = canvas.getAllByRole("button", { name: "Bearbeiten" });
    await userEvent.click(edit);
    await expect(args.onRename).toHaveBeenCalledTimes(1);
    const [deleteButton] = canvas.getAllByRole("button", { name: "Löschen" });
    await userEvent.click(deleteButton);
    await expect(args.onDelete).toHaveBeenCalledTimes(1);
  },
});

export const Create = meta.story({
  args: {
    state: {
      ...loaded,
      notice: "refused",
      dialog: {
        kind: "create",
        form: { displayName: "", nameProblem: "invalid" },
      },
    },
  },
});

export const Rename = meta.story({
  args: {
    state: {
      ...existing,
      busy: "pending",
      notice: "invalid-period",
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
  play: async ({ canvas }) => {
    const [deleteButton] = canvas.getAllByRole("button", { name: "Löschen" });
    await expect(deleteButton).toBeDisabled();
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

export const WithPermissions = meta.story({
  args: { permissions: { kind: "offered", onOpen: openPermissions } },
  play: async ({ canvas }) => {
    const [actions] = canvas.getAllByRole("button", {
      name: "Aktionen für Senior",
    });
    await userEvent.click(actions as HTMLElement);
    const menu = await screen.findByRole("menu");
    await userEvent.click(
      within(menu).getByRole("menuitem", { name: "Rechte" }),
    );
    await expect(openPermissions).toHaveBeenCalledWith("p-1");
    await waitFor(() =>
      expect(screen.queryByRole("menu")).not.toBeInTheDocument(),
    );
  },
});
