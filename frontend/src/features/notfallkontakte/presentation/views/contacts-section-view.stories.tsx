import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type ContactsProblem,
  type ContactsSectionState,
  ContactsSectionView,
} from "./contacts-section-view";

const viewing: ContactsSectionState = {
  section: {
    kind: "loaded",
    contacts: [
      {
        id: "c-1",
        name: "Anna Muster",
        details: [
          { kind: "phone", value: "0151 2345678", href: "tel:01512345678" },
          {
            kind: "email",
            value: "anna@example.org",
            href: "mailto:anna@example.org",
          },
          { kind: "comment", value: "Mutter, abends erreichbar" },
        ],
      },
      {
        id: "c-2",
        name: "Bernd Muster",
        details: [
          { kind: "phone", value: "030 123456", href: "tel:030123456" },
        ],
      },
    ],
    isEditable: false,
  },
  dialog: { kind: "closed" },
  toast: { kind: "none" },
};

const editing: ContactsSectionState = {
  ...viewing,
  section: {
    ...viewing.section,
    isEditable: true,
  } as ContactsSectionState["section"],
};

const open = (problem: ContactsProblem): ContactsSectionState => ({
  ...editing,
  dialog: {
    kind: "open",
    contacts: [
      {
        key: "c-1",
        name: "Anna Muster",
        phone: "0151 2345678",
        email: "anna@example.org",
        comment: "Mutter, abends erreichbar",
        isNameMissing: false,
      },
      {
        key: "new-1",
        name: "",
        phone: "",
        email: "",
        comment: "",
        isNameMissing: problem === "nameMissing",
      },
    ],
    problem,
    submitState: "enabled",
    addState: "enabled",
  },
});

const meta = preview.meta({
  title: "Features/Notfallkontakte/ProfileSection",
  component: ContactsSectionView,
  parameters: {
    layout: "padded",
    overlay: true,
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: viewing,
    onEdit: fn(),
    onChange: fn(),
    onAdd: fn(),
    onRemove: fn(),
    onSubmit: fn(),
    onClose: fn(),
  },
});

/** The dialog of the dark copy opened last, so only it takes input. */
const dialogOf = (canvasElement: HTMLElement) =>
  within(
    within(canvasElement.ownerDocument.body)
      .getAllByRole("dialog", { name: "Notfallkontakte bearbeiten" })
      .at(-1) as HTMLElement,
  );

export const Viewing = meta.story({
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("link", { name: "0151 2345678" })[0],
    ).toHaveAttribute("href", "tel:01512345678");
    await expect(
      canvas.getAllByRole("link", { name: "anna@example.org" })[0],
    ).toHaveAttribute("href", "mailto:anna@example.org");
    await expect(
      canvas.getAllByText("Mutter, abends erreichbar")[0],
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

export const Empty = meta.story({
  args: {
    state: {
      ...viewing,
      section: { kind: "loaded", contacts: [], isEditable: true },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Keine Notfallkontakte angegeben.")[0],
    ).toBeVisible();
  },
});

export const Hidden = meta.story({
  args: { state: { ...viewing, section: { kind: "hidden" } } },
  play: async ({ canvas }) => {
    await expect(canvas.queryAllByText("Notfallkontakte")).toHaveLength(0);
  },
});

export const Loading = meta.story({
  args: { state: { ...viewing, section: { kind: "loading" } } },
});

export const LoadFailed = meta.story({
  args: { state: { ...viewing, section: { kind: "failed" } } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText(
        "Die Notfallkontakte konnten nicht geladen werden.",
      )[0],
    ).toBeVisible();
  },
});

export const DialogOpen = meta.story({
  args: { state: open("none") },
  play: async ({ args, canvasElement }) => {
    const dialog = dialogOf(canvasElement);
    await userEvent.type(
      dialog.getAllByRole("textbox", { name: /Name/ })[1] as HTMLElement,
      "C",
    );
    await expect(args.onChange).toHaveBeenCalledWith("new-1", "name", "C");
    const [, remove] = dialog.getAllByRole("button", { name: "Entfernen" });
    await userEvent.click(remove as HTMLElement);
    await expect(args.onRemove).toHaveBeenCalledWith("new-1");
    await userEvent.click(
      dialog.getByRole("button", { name: "Notfallkontakt hinzufügen" }),
    );
    await expect(args.onAdd).toHaveBeenCalledTimes(1);
    await userEvent.click(dialog.getByRole("button", { name: "Speichern" }));
    await expect(args.onSubmit).toHaveBeenCalledTimes(1);
  },
});

export const NameMissing = meta.story({
  args: { state: open("nameMissing") },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(
      body.getAllByText("Bitte gib einen Namen an.")[0],
    ).toBeVisible();
    await expect(
      body.getAllByText("Jeder Notfallkontakt braucht einen Namen.")[0],
    ).toBeVisible();
  },
});

export const EmailMalformed = meta.story({
  args: { state: open("emailMalformed") },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(
      body.getAllByText(
        "Eine E-Mail-Adresse ist nicht gültig. Bitte prüfe sie.",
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
      body.getAllByText("Die Notfallkontakte sind gespeichert.")[0],
    ).toBeVisible();
  },
});
