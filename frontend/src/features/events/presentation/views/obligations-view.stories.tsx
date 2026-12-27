import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { type ObligationsState, ObligationsView } from "./obligations-view";

const obligations = [
  { id: "ob-1", displayName: "inoffiziell", abbreviation: "io" },
  { id: "ob-2", displayName: "offiziell", abbreviation: "o" },
  { id: "ob-3", displayName: "hochoffiziell", abbreviation: "ho" },
];

const loaded: ObligationsState = {
  list: { kind: "loaded", obligations },
  selectedId: undefined,
  detail: { kind: "none" },
  dialog: { kind: "none" },
  notice: "none",
  toast: { kind: "none" },
  busy: "enabled",
};

const existing: ObligationsState = {
  ...loaded,
  selectedId: "ob-3",
  detail: { kind: "existing", obligation: obligations[2] ?? obligations[0] },
};

const meta = preview.meta({
  title: "Features/Events/Obligations",
  component: ObligationsView,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: loaded,
    onSelect: fn(),
    onDetailClose: fn(),
    onMove: fn(),
    onCreate: fn(),
    onEdit: fn(),
    onDelete: fn(),
    onFormChange: fn(),
    onDialogSubmit: fn(),
    onDialogClose: fn(),
  },
});

export const NothingSelected = meta.story({
  play: async ({ args, canvasElement }) => {
    const canvas = topmost(canvasElement);
    const [row] = canvas.getAllByRole("row", { name: /hochoffiziell/ });
    await userEvent.click(row);
    await expect(args.onSelect).toHaveBeenCalledWith("ob-3");
  },
});

export const InUse = meta.story({
  args: { state: { ...existing, notice: "in-use" } },
  play: async ({ args, canvasElement }) => {
    const canvas = topmost(canvasElement);
    await expect(
      canvas.getAllByText(
        "Diese Verbindlichkeit wird noch von Terminen verwendet und lässt sich nicht löschen.",
      )[0],
    ).toBeVisible();
    const [actions] = canvas.getAllByRole("button", {
      name: "Aktionen für hochoffiziell",
    });
    await userEvent.click(actions);
    const menu = await within(canvasElement.ownerDocument.body).findByRole(
      "menu",
      { name: "Aktionen für hochoffiziell" },
    );
    await userEvent.click(
      within(menu).getByRole("menuitem", { name: "Löschen" }),
    );
    await expect(args.onDelete).toHaveBeenCalledTimes(1);
  },
});

export const Create = meta.story({
  args: {
    state: {
      ...loaded,
      dialog: {
        kind: "create",
        form: {
          displayName: "",
          abbreviation: "",
          nameProblem: "invalid",
          abbreviationProblem: "invalid",
        },
      },
    },
  },
  play: async ({ canvasElement }) => {
    const dialog = within(canvasElement.ownerDocument.body);
    await expect(
      dialog.getAllByText("Bitte gib ein Kürzel an.")[0],
    ).toBeVisible();
  },
});

export const Edit = meta.story({
  args: {
    state: {
      ...existing,
      busy: "pending",
      dialog: {
        kind: "edit",
        form: {
          displayName: "hochoffiziell",
          abbreviation: "ho",
          nameProblem: "none",
          abbreviationProblem: "none",
        },
      },
    },
  },
});

export const ConfirmDelete = meta.story({
  args: {
    state: { ...existing, dialog: { kind: "delete", name: "hochoffiziell" } },
  },
});

export const Loading = meta.story({
  args: { state: { ...loaded, list: { kind: "loading" } } },
});

export const Failed = meta.story({
  args: { state: { ...loaded, list: { kind: "failed" } } },
});

/**
 * The side panel opens outside the story canvas, once per theme; only the
 * dialog opened last takes input. Without one, the whole page.
 */
function topmost(canvasElement: HTMLElement): ReturnType<typeof within> {
  const body = canvasElement.ownerDocument.body;
  return within(within(body).queryAllByRole("dialog").at(-1) ?? body);
}
