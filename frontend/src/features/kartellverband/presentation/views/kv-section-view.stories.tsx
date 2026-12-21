import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { type KvSectionState, KvSectionView } from "./kv-section-view";

const viewing: KvSectionState = {
  section: {
    kind: "loaded",
    number: {
      kind: "set",
      kvNumber: "B1234",
      link: "https://kv-intern.example/bundesbrueder/B1234",
    },
    isEditable: false,
  },
  dialog: { kind: "closed" },
  toast: { kind: "none" },
};

const editing: KvSectionState = {
  ...viewing,
  section: {
    ...viewing.section,
    isEditable: true,
  } as KvSectionState["section"],
};

const open = (
  problem: "none" | "malformed" | "taken" | "failed",
): KvSectionState => ({
  ...editing,
  dialog: { kind: "open", value: "b12", problem, submitState: "enabled" },
});

const meta = preview.meta({
  title: "Features/Kartellverband/ProfileSection",
  component: KvSectionView,
  parameters: {
    layout: "padded",
    overlay: true,
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: viewing,
    onEdit: fn(),
    onChange: fn(),
    onSubmit: fn(),
    onClose: fn(),
  },
});

export const Viewing = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("B1234")[0]).toBeVisible();
    await expect(
      canvas.getAllByRole("link", { name: "Profil im KV-Intern" })[0],
    ).toBeVisible();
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

export const NotGiven = meta.story({
  args: {
    state: {
      ...viewing,
      section: { kind: "loaded", number: { kind: "none" }, isEditable: true },
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Nicht angegeben")[0]).toBeVisible();
    await expect(
      canvas.queryAllByRole("link", { name: "Profil im KV-Intern" }),
    ).toHaveLength(0);
  },
});

export const Hidden = meta.story({
  args: { state: { ...viewing, section: { kind: "hidden" } } },
  play: async ({ canvas }) => {
    await expect(canvas.queryAllByText("Kartellverband")).toHaveLength(0);
  },
});

export const Loading = meta.story({
  args: { state: { ...viewing, section: { kind: "loading" } } },
});

export const DialogOpen = meta.story({
  args: { state: open("none") },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    // The dialog of the dark copy opened last, so only it takes input.
    const dialog = within(
      body
        .getAllByRole("dialog", { name: "Kartellverband bearbeiten" })
        .at(-1) as HTMLElement,
    );
    await userEvent.type(
      dialog.getByRole("textbox", { name: /KV-Nummer/ }),
      "3",
    );
    await expect(args.onChange).toHaveBeenCalledWith("b123");
    await userEvent.click(dialog.getByRole("button", { name: "Speichern" }));
    await expect(args.onSubmit).toHaveBeenCalledTimes(1);
  },
});

export const Malformed = meta.story({
  args: { state: open("malformed") },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(
      body.getAllByText("Die KV-Nummer hat nicht die erwartete Form.")[0],
    ).toBeVisible();
  },
});

export const Taken = meta.story({
  args: { state: open("taken") },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(
      body.getAllByText("Diese KV-Nummer hat schon ein anderes Mitglied.")[0],
    ).toBeVisible();
  },
});

export const Saved = meta.story({
  args: { state: { ...editing, toast: { kind: "saved", key: 1 } } },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(
      body.getAllByText("Die KV-Daten sind gespeichert.")[0],
    ).toBeVisible();
  },
});
