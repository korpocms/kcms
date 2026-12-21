import { expect, fn, userEvent } from "storybook/test";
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
  notice: "none",
  busy: "enabled",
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
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: loaded,
    navigation: null,
    onSelect: fn(),
    onCreate: fn(),
    onDisplayNameChange: fn(),
    onMove: fn(),
    onIsMemberChange: fn(),
    onSave: fn(),
    onDelete: fn(),
  },
});

export const NothingSelected = meta.story({
  play: async ({ args, canvas }) => {
    const [create] = canvas.getAllByRole("button", { name: "Neuer Status" });
    await userEvent.click(create);
    await expect(args.onCreate).toHaveBeenCalledTimes(1);
  },
});

export const Existing = meta.story({
  args: {
    state: {
      ...loaded,
      selectedId: "s-1",
      notice: "saved",
      detail: { kind: "existing", title: "Fux", form },
    },
  },
});

export const NewWithProblems = meta.story({
  args: {
    state: {
      ...loaded,
      notice: "refused",
      detail: {
        kind: "new",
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

export const Loading = meta.story({
  args: {
    state: { ...loaded, list: { kind: "loading" }, notice: "failed" },
  },
});

export const Failed = meta.story({
  args: { state: { ...loaded, list: { kind: "failed" } } },
});
