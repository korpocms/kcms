import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type BierfamilieSectionState,
  BierfamilieSectionView,
  type LeibburschProblem,
} from "./bierfamilie-section-view";

const viewing: BierfamilieSectionState = {
  section: {
    kind: "loaded",
    leibbursch: {
      kind: "set",
      relative: { memberId: "m-2", name: "Bernd Bursch", since: "2024-05-01" },
    },
    leibfuechse: [
      { memberId: "m-3", name: "Fritz Fux", since: "2025-11-11" },
      { memberId: "m-4", name: "Felix Fuchs", since: "2026-04-20" },
    ],
    isEditable: false,
  },
  dialog: { kind: "closed" },
  toast: { kind: "none" },
};

const editing: BierfamilieSectionState = {
  ...viewing,
  section: {
    ...viewing.section,
    isEditable: true,
  } as BierfamilieSectionState["section"],
};

type Choices = Extract<
  BierfamilieSectionState["dialog"],
  { kind: "open" }
>["choices"];

const open = (
  problem: LeibburschProblem,
  choices: Choices = {
    kind: "loaded",
    members: [
      { memberId: "m-2", name: "Bernd Bursch" },
      { memberId: "m-5", name: "Otto Anders" },
    ],
  },
): BierfamilieSectionState => ({
  ...editing,
  dialog: {
    kind: "open",
    leibburschId: "m-2",
    since: "2024-05-01",
    choices,
    problem,
    submitState: "enabled",
  },
});

const meta = preview.meta({
  title: "Features/Bierfamilie/ProfileSection",
  component: BierfamilieSectionView,
  parameters: {
    layout: "padded",
    overlay: true,
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: viewing,
    profileHref: (memberId: string) => `/app/profile/${memberId}`,
    onEdit: fn(),
    onLeibburschChange: fn(),
    onSinceChange: fn(),
    onSubmit: fn(),
    onClose: fn(),
  },
});

export const Viewing = meta.story({
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("link", { name: "Bernd Bursch" })[0],
    ).toHaveAttribute("href", "/app/profile/m-2");
    await expect(
      canvas.getAllByText("Leibbursch · seit 01.05.24")[0],
    ).toBeVisible();
    await expect(canvas.getAllByText("Fritz Fux")[0]).toBeVisible();
    await expect(
      canvas.queryAllByRole("button", { name: "Bearbeiten" }),
    ).toHaveLength(0);
  },
});

export const Editing = meta.story({
  args: { state: editing },
  play: async ({ args, canvas }) => {
    const [edit] = canvas.getAllByRole("button", { name: "Bearbeiten" });
    await userEvent.click(edit as HTMLElement);
    await expect(args.onEdit).toHaveBeenCalledTimes(1);
  },
});

export const Empty = meta.story({
  args: {
    state: {
      ...editing,
      section: {
        kind: "loaded",
        leibbursch: { kind: "none" },
        leibfuechse: [],
        isEditable: true,
      },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText(
        "Noch kein Leibbursch und keine Leibfüchse eingetragen.",
      )[0],
    ).toBeVisible();
  },
});

export const Hidden = meta.story({
  args: { state: { ...viewing, section: { kind: "hidden" } } },
  play: async ({ canvas }) => {
    await expect(canvas.queryAllByText("Bierfamilie")).toHaveLength(0);
  },
});

export const Loading = meta.story({
  args: { state: { ...viewing, section: { kind: "loading" } } },
});

export const Failed = meta.story({
  args: { state: { ...viewing, section: { kind: "failed" } } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Die Bierfamilie konnte nicht geladen werden.")[0],
    ).toBeVisible();
  },
});

export const PanelOpen = meta.story({
  args: { state: open("none") },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    // The panel of the dark copy opened last, so only it takes input.
    const panel = within(
      body
        .getAllByRole("dialog", { name: "Leibbursch bearbeiten" })
        .at(-1) as HTMLElement,
    );
    await expect(
      panel.getByText(
        "Deine Leibfüchse tragen dich selbst als Leibbursch ein.",
      ),
    ).toBeVisible();
    await userEvent.selectOptions(
      panel.getByRole("combobox", { name: "Leibbursch" }),
      "Kein Leibbursch",
    );
    await expect(args.onLeibburschChange).toHaveBeenCalledWith("");
    await userEvent.click(panel.getByRole("button", { name: "Speichern" }));
    await expect(args.onSubmit).toHaveBeenCalledTimes(1);
  },
});

export const ChoicesLoading = meta.story({
  args: { state: open("none", { kind: "loading" }) },
});

export const ChoicesFailed = meta.story({
  args: { state: open("none", { kind: "failed" }) },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(
      body.getAllByText("Die Mitglieder konnten nicht geladen werden.")[0],
    ).toBeVisible();
  },
});

export const MissingSince = meta.story({
  args: { state: open("missing-since") },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(body.getAllByText("Bitte gib ein Datum an.")[0]).toBeVisible();
  },
});

export const SelfAsLeibbursch = meta.story({
  args: { state: open("self-as-leibbursch") },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(
      body.getAllByText(
        "Ein Mitglied kann nicht sein eigener Leibbursch sein.",
      )[0],
    ).toBeVisible();
  },
});

export const UnknownMember = meta.story({
  args: { state: open("unknown-member") },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(
      body.getAllByText(
        "Dieses Mitglied gibt es nicht mehr. Bitte wähle ein anderes.",
      )[0],
    ).toBeVisible();
  },
});

export const SaveFailed = meta.story({
  args: { state: open("failed") },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(
      body.getAllByText(
        "Das hat gerade nicht geklappt. Bitte versuche es erneut.",
      )[0],
    ).toBeVisible();
  },
});

export const Saved = meta.story({
  args: { state: { ...editing, toast: { kind: "saved", key: 1 } } },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(
      body.getAllByText("Der Leibbursch ist gespeichert.")[0],
    ).toBeVisible();
  },
});
