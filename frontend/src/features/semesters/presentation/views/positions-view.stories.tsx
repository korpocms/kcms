import { expect, fn, userEvent } from "storybook/test";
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
  notice: "none",
  busy: "enabled",
};

const form = {
  displayName: "Senior",
  nameProblem: "none",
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
    navigation: null,
    onSelect: fn(),
    onCreate: fn(),
    onDisplayNameChange: fn(),
    onMove: fn(),
    onSave: fn(),
    onDelete: fn(),
  },
});

export const NothingSelected = meta.story({
  play: async ({ args, canvas }) => {
    const [create] = canvas.getAllByRole("button", {
      name: "Neue Charge oder neues Amt",
    });
    await userEvent.click(create);
    await expect(args.onCreate).toHaveBeenCalledTimes(1);
  },
});

export const Existing = meta.story({
  args: {
    state: {
      ...loaded,
      selectedId: "p-1",
      notice: "saved",
      detail: { kind: "existing", title: "Senior", form },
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
          displayName: "",
          nameProblem: "invalid",
        },
      },
    },
  },
});

export const Loading = meta.story({
  args: {
    state: {
      ...loaded,
      list: { kind: "loading" },
      notice: "invalid-period",
    },
  },
});

export const Failed = meta.story({
  args: {
    state: { ...loaded, list: { kind: "failed" }, notice: "failed" },
  },
});
