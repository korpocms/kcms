import { expect, fn, userEvent } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { type SemestersState, SemestersView } from "./semesters-view";

const loaded: SemestersState = {
  list: {
    kind: "loaded",
    semesters: [
      {
        id: "sem-1",
        displayName: "WS 2026/27",
        startsOn: "2026-10-01",
        endsOn: "2027-03-31",
      },
    ],
  },
  selectedId: undefined,
  detail: { kind: "none" },
  notice: "none",
  busy: "enabled",
};

const form = {
  displayName: "WS 2026/27",
  startsOn: "2026-10-01",
  endsOn: "2027-03-31",
  nameProblem: "none",
  startsOnProblem: "none",
  endsOnProblem: "none",
} as const;

const meta = preview.meta({
  title: "Features/Semesters/Semesters",
  component: SemestersView,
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
    onStartsOnChange: fn(),
    onEndsOnChange: fn(),
    onSave: fn(),
    onDelete: fn(),
    onNewPositionChange: fn(),
    onNewMemberChange: fn(),
    onAddAssignment: fn(),
    onRemoveAssignment: fn(),
  },
});

export const NothingSelected = meta.story({
  play: async ({ args, canvas }) => {
    const [semester] = canvas.getAllByRole("button", { name: /WS 2026\/27/ });
    await userEvent.click(semester);
    await expect(args.onSelect).toHaveBeenCalledWith("sem-1");
  },
});

export const Existing = meta.story({
  args: {
    state: {
      ...loaded,
      selectedId: "sem-1",
      notice: "saved",
      detail: {
        kind: "existing",
        title: "WS 2026/27",
        form,
        assignments: [
          {
            id: "p-1|m-1",
            position: { kind: "known", name: "Senior" },
            member: { kind: "known", name: "Max Muster" },
          },
          {
            id: "p-2|m-2",
            position: { kind: "unknown" },
            member: { kind: "unknown" },
          },
        ],
        positionOptions: [{ value: "p-1", label: "Senior" }],
        memberOptions: [{ value: "m-1", label: "Max Muster" }],
        newPositionId: "p-1",
        newMemberId: "m-1",
      },
    },
  },
  play: async ({ args, canvas }) => {
    const [remove] = canvas.getAllByRole("button", { name: "Entfernen" });
    await userEvent.click(remove);
    await expect(args.onRemoveAssignment).toHaveBeenCalledWith("p-1|m-1");
  },
});

export const NewWithProblems = meta.story({
  args: {
    state: {
      ...loaded,
      notice: "invalid-period",
      detail: {
        kind: "new",
        form: {
          ...form,
          displayName: "",
          startsOn: "1.10.",
          nameProblem: "invalid",
          startsOnProblem: "invalid",
          endsOnProblem: "invalid",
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
      detail: { kind: "loading" },
      notice: "refused",
    },
  },
});

export const Failed = meta.story({
  args: {
    state: {
      ...loaded,
      list: { kind: "failed" },
      detail: { kind: "failed" },
      notice: "failed",
    },
  },
});
