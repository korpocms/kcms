import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type AddDialog,
  type Participation,
  ParticipantsView,
  type ParticipationState,
} from "./participants-view";

type Shown = Extract<ParticipationState, { kind: "shown" }>;

const bernd = {
  memberId: "m-1",
  name: "Bernd Bauer",
  href: "#bernd",
  isOwn: false,
  isRemovable: false,
  removeState: "enabled",
} as const;
const anton = {
  ...bernd,
  memberId: "m-2",
  name: "Anton Lehmann",
  href: "#anton",
};

const viewer: Shown = {
  kind: "shown",
  offer: "sign-up",
  offerState: "enabled",
  people: [bernd, anton],
  isCancelled: false,
  canAdd: false,
  notice: "none",
  dialog: { kind: "closed" },
};
const manager: Shown = {
  ...viewer,
  people: [
    { ...bernd, isRemovable: true },
    { ...anton, isRemovable: true },
  ],
  canAdd: true,
};
const dialog: Extract<AddDialog, { kind: "open" }> = {
  kind: "open",
  dateTitle: "125. Stiftungsfest · KStV Rheno-Palatia Köln",
  query: "",
  choices: {
    kind: "loaded",
    members: [
      { memberId: "m-2", name: "Anton Lehmann", isParticipant: true },
      { memberId: "m-1", name: "Bernd Bauer", isParticipant: true },
      { memberId: "m-3", name: "Elias Krüger", isParticipant: false },
      { memberId: "m-4", name: "Emil Sommer", isParticipant: false },
      { memberId: "m-5", name: "Jonas Klein", isParticipant: false },
    ],
  },
  chosen: [],
  notice: "none",
  submitState: "disabled",
};

const handlers = {
  onSignUp: fn(),
  onSignOff: fn(),
  onRemove: fn(),
  onAdd: fn(),
  onQueryChange: fn(),
  onChosenChange: fn(),
  onSubmit: fn(),
  onClose: fn(),
};
const showing = (state: Shown): { participation: Participation } => ({
  participation: { state, ...handlers },
});

/** Only the last dialog of the themes side by side takes presses. */
const topDialog = (canvasElement: HTMLElement) =>
  within(
    within(canvasElement.ownerDocument.body)
      .getAllByRole("dialog", { name: "Chargierte hinzufügen" })
      .at(-1) as HTMLElement,
  );

const meta = preview.meta({
  title: "Features/Chargieren/Participants",
  component: ParticipantsView,
  parameters: { screenshot: { widths: [390, 1280] } },
  args: showing(viewer),
});

/** Who only sees Chargiertermine changes nobody but themselves. */
export const Viewer = meta.story({
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("heading", { name: "Chargenabordnung (2)" })[0],
    ).toBeVisible();
    await expect(
      canvas.getAllByRole("link", { name: "Bernd Bauer" })[0],
    ).toHaveAttribute("href", "#bernd");
    await expect(canvas.queryAllByRole("button")).toHaveLength(0);
  },
});

/** Who may not see members reads the names without links. */
export const WithoutLinks = meta.story({
  args: showing({
    ...viewer,
    people: [
      { ...bernd, href: undefined },
      { ...anton, href: undefined },
    ],
  }),
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Bernd Bauer")[0]).toBeVisible();
    await expect(canvas.queryAllByRole("link")).toHaveLength(0);
  },
});

/** The user is marked, and signs off instead of being removed. */
export const Manager = meta.story({
  args: showing({
    ...manager,
    offer: "sign-off",
    people: [
      { ...bernd, isOwn: true },
      { ...anton, isRemovable: true },
    ],
  }),
  play: async ({ args, canvas }) => {
    await expect(canvas.getAllByText("Du")[0]).toBeVisible();
    await expect(
      canvas.queryAllByRole("button", { name: "Bernd Bauer entfernen" }),
    ).toHaveLength(0);
    await userEvent.click(
      canvas.getAllByRole("button", { name: "Anton Lehmann entfernen" })[0],
    );
    await expect(args.participation.onRemove).toHaveBeenCalledWith("m-2");
    await userEvent.click(
      canvas.getAllByRole("button", { name: "Hinzufügen" })[0],
    );
    await expect(args.participation.onAdd).toHaveBeenCalled();
  },
});

export const Empty = meta.story({
  args: showing({ ...manager, people: [] }),
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("heading", { name: "Chargenabordnung" })[0],
    ).toBeVisible();
    await expect(
      canvas.getAllByText("Noch niemand angemeldet.")[0],
    ).toBeVisible();
  },
});

/** Nobody is added any more, but managers still remove. */
export const Cancelled = meta.story({
  args: showing({ ...manager, isCancelled: true, canAdd: false }),
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText(/Neue Anmeldungen sind nicht mehr möglich/)[0],
    ).toBeVisible();
    await expect(
      canvas.queryAllByRole("button", { name: "Hinzufügen" }),
    ).toHaveLength(0);
    await expect(
      canvas.getAllByRole("button", { name: "Bernd Bauer entfernen" })[0],
    ).toBeEnabled();
  },
});

/** The list stays as it was, with the reason above it. */
export const Failed = meta.story({
  args: showing({ ...manager, notice: "failed" }),
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("alert")[0]).toHaveTextContent(
      "Das hat gerade nicht geklappt.",
    );
    await expect(
      canvas.getAllByRole("link", { name: "Anton Lehmann" })[0],
    ).toBeVisible();
  },
});

export const AddDialogOpen = meta.story({
  parameters: { overlay: true },
  args: showing({
    ...manager,
    dialog: { ...dialog, chosen: ["m-4"], submitState: "enabled" },
  }),
  play: async ({ args, canvasElement }) => {
    const page = topDialog(canvasElement);
    const [present] = page.getAllByRole("checkbox", { name: "Bernd Bauer" });
    await expect(present).toBeChecked();
    await expect(present).toBeDisabled();
    await userEvent.click(
      page.getAllByRole("checkbox", { name: "Jonas Klein" })[0],
    );
    await expect(args.participation.onChosenChange).toHaveBeenCalledWith([
      "m-4",
      "m-5",
    ]);
    await userEvent.type(page.getAllByRole("searchbox")[0], "k");
    await expect(args.participation.onQueryChange).toHaveBeenCalledWith("k");
    await userEvent.click(
      page.getAllByRole("button", { name: "1 hinzufügen" })[0],
    );
    await expect(args.participation.onSubmit).toHaveBeenCalledTimes(1);
  },
});

export const AddDialogNobodyFound = meta.story({
  parameters: { overlay: true },
  args: showing({
    ...manager,
    dialog: {
      ...dialog,
      query: "xy",
      choices: { kind: "nobody-found" },
    },
  }),
  play: async ({ canvasElement }) => {
    const page = topDialog(canvasElement);
    await expect(page.getAllByText("Niemand gefunden.")[0]).toBeVisible();
    await expect(
      page.getAllByRole("button", { name: "Hinzufügen" }).at(-1),
    ).toBeDisabled();
  },
});

/** Someone left meanwhile: nobody was added, and the choice stays. */
export const AddDialogRefused = meta.story({
  parameters: { overlay: true },
  args: showing({
    ...manager,
    dialog: {
      ...dialog,
      chosen: ["m-4"],
      notice: "unknown-member",
      submitState: "enabled",
    },
  }),
  play: async ({ canvasElement }) => {
    const page = topDialog(canvasElement);
    await expect(page.getAllByRole("alert")[0]).toHaveTextContent(
      "Es wurde niemand hinzugefügt.",
    );
    await expect(
      page.getAllByRole("checkbox", { name: "Emil Sommer" })[0],
    ).toBeChecked();
  },
});
