import { expect, fn, screen, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type ManageListsRecord,
  type ManageListsRow,
  type ManageListsState,
  ManageListsView,
  type StatusRuleRow,
} from "./manage-lists-view";

const text = (value: string) => ({ kind: "text" as const, text: value });
const EMPTY = { kind: "empty" as const };

const ROWS: readonly ManageListsRow[] = [
  {
    id: "l-aktivenpost",
    name: "Aktivenpost",
    description: text("Neuigkeiten aus dem Alltag der Aktivitas."),
    profile: "shown",
    memberCount: 23,
  },
  {
    id: "l-bierkasse",
    name: "Bierkasse",
    description: EMPTY,
    profile: "shown",
    memberCount: 1,
  },
  {
    id: "l-entwickler",
    name: "Entwickler",
    description: text("Wer an KCMS mitarbeitet."),
    profile: "hidden",
    memberCount: 0,
  },
];

const RULES: readonly StatusRuleRow[] = [
  { statusId: "s-fux", name: "Fux", rule: "always" },
  { statusId: "s-bursch", name: "Bursch", rule: "always" },
  { statusId: "s-inaktiv", name: "Inaktiver", rule: "opt_out" },
  { statusId: "s-ah", name: "Alter Herr", rule: "opt_in" },
  { statusId: "s-gattin", name: "Gattin", rule: "by_hand" },
  { statusId: "s-gast", name: "Verkehrsgast", rule: "never" },
];

const AKTIVENPOST: ManageListsRecord = {
  name: "Aktivenpost",
  description: text("Neuigkeiten aus dem Alltag der Aktivitas."),
  profile: "shown",
  memberCount: 23,
  rules: RULES,
};

const loaded: ManageListsState = {
  access: "manage",
  list: { kind: "loaded", rows: ROWS },
  selectedId: undefined,
  detail: { kind: "none" },
  dialog: { kind: "none" },
  notice: "none",
  toast: { kind: "none" },
  busy: "enabled",
};

const chosen: ManageListsState = {
  ...loaded,
  selectedId: "l-aktivenpost",
  detail: { kind: "loaded", record: AKTIVENPOST },
};

const meta = preview.meta({
  title: "Features/DistributionLists/Manage",
  component: ManageListsView,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: loaded,
    onSelect: fn(),
    onDetailClose: fn(),
    onCreate: fn(),
    onEditSettings: fn(),
    onEditRules: fn(),
    onDelete: fn(),
    onSettingsChange: fn(),
    onRuleChange: fn(),
    onDialogSubmit: fn(),
    onDialogClose: fn(),
  },
});

function topmost(canvasElement: HTMLElement): ReturnType<typeof within> {
  const body = canvasElement.ownerDocument.body;
  return within(within(body).queryAllByRole("dialog").at(-1) ?? body);
}

/** Every Verteiler with its description, members, and the hidden mark. */
export const List = meta.story({
  play: async ({ canvas, args }) => {
    await expect(
      canvas.getAllByRole("heading", { level: 1, name: "Verteiler" })[0],
    ).toBeVisible();
    await expect(canvas.getAllByText("3 Verteiler")[0]).toBeVisible();
    await expect(canvas.getAllByText("Verborgen")[0]).toBeVisible();
    await expect(canvas.getAllByText("23")[0]).toBeVisible();
    await userEvent.click(canvas.getAllByText("Bierkasse")[0] as HTMLElement);
    await expect(args.onSelect).toHaveBeenCalledWith("l-bierkasse");
    await userEvent.click(
      canvas.getAllByRole("button", {
        name: "Verteiler anlegen",
      })[0] as HTMLElement,
    );
    await expect(args.onCreate).toHaveBeenCalled();
  },
});

/** The chosen Verteiler beside the list, with its settings and rules. */
export const Detail = meta.story({
  args: { state: chosen },
  play: async ({ args, canvasElement }) => {
    await screen.findAllByRole("dialog");
    const panel = topmost(canvasElement);
    await expect(
      panel.getByRole("heading", { name: "Aktivenpost" }),
    ).toBeVisible();
    await expect(panel.getByText("23 Mitglieder")).toBeVisible();
    await expect(panel.getByText("Sichtbar")).toBeVisible();
    for (const rule of ["Abmeldbar", "Anmeldbar", "Von Hand", "Nie"]) {
      await expect(panel.getByText(rule)).toBeVisible();
    }
    const [settings, rules] = panel.getAllByRole("button", {
      name: "Bearbeiten",
    });
    await userEvent.click(settings as HTMLElement);
    await expect(args.onEditSettings).toHaveBeenCalled();
    await userEvent.click(rules as HTMLElement);
    await expect(args.onEditRules).toHaveBeenCalled();
    await userEvent.click(
      panel.getByRole("button", { name: "Aktionen für Aktivenpost" }),
    );
    const menu = await screen.findByRole("menu");
    await userEvent.click(
      within(menu).getByRole("menuitem", { name: "Löschen" }),
    );
    await expect(args.onDelete).toHaveBeenCalled();
  },
});

/** Whoever may only see the Verteiler gets no actions. */
export const ReadOnly = meta.story({
  args: { state: { ...chosen, access: "view" } },
  play: async ({ canvas, canvasElement }) => {
    await screen.findAllByRole("dialog");
    const panel = topmost(canvasElement);
    await expect(panel.getByText("Regeln nach Status")).toBeVisible();
    await expect(
      panel.queryByRole("button", { name: "Bearbeiten" }),
    ).toBeNull();
    await expect(panel.queryByRole("button", { name: /^Aktionen/ })).toBeNull();
    await expect(
      canvas.queryByRole("button", { name: "Verteiler anlegen" }),
    ).toBeNull();
  },
});

/** The Verteiler is loading beside the list. */
export const DetailLoading = meta.story({
  args: { state: { ...chosen, detail: { kind: "loading" } } },
});

/** The Verteiler could not be loaded. */
export const DetailFailed = meta.story({
  args: { state: { ...chosen, detail: { kind: "failed" } } },
  play: async ({ canvasElement }) => {
    await screen.findAllByRole("dialog");
    await expect(
      topmost(canvasElement).getByText(
        "Der Verteiler konnte nicht geladen werden.",
      ),
    ).toBeVisible();
  },
});

/** Someone else deleted the chosen Verteiler. */
export const DetailGone = meta.story({
  args: { state: { ...chosen, detail: { kind: "gone" } } },
});

/** The installation has no statuses yet, so there is no rule to set. */
export const DetailWithoutStatuses = meta.story({
  args: {
    state: {
      ...chosen,
      detail: { kind: "loaded", record: { ...AKTIVENPOST, rules: [] } },
    },
  },
});

/** A new Verteiler: its settings first. */
export const Create = meta.story({
  args: {
    state: {
      ...loaded,
      dialog: {
        kind: "settings",
        mode: "create",
        form: { name: "", description: "", hidden: false },
        problems: { name: "none", description: "none" },
      },
    },
  },
  play: async ({ args, canvasElement }) => {
    const dialog = topmost(canvasElement);
    await expect(
      dialog.getByRole("heading", { name: "Verteiler anlegen" }),
    ).toBeVisible();
    await userEvent.type(dialog.getByRole("textbox", { name: /^Name/ }), "A");
    await expect(args.onSettingsChange).toHaveBeenCalledWith({ name: "A" });
    await userEvent.click(
      dialog.getByRole("checkbox", { name: /Im Profil verbergen/ }),
    );
    await expect(args.onSettingsChange).toHaveBeenCalledWith({ hidden: true });
    await userEvent.click(dialog.getByRole("button", { name: "Speichern" }));
    await expect(args.onDialogSubmit).toHaveBeenCalled();
  },
});

/** The server refused the name; the description is too long. */
export const SettingsRefused = meta.story({
  args: {
    state: {
      ...chosen,
      dialog: {
        kind: "settings",
        mode: "change",
        form: {
          name: "bierkasse",
          description: "Neuigkeiten aus dem Alltag der Aktivitas. ".repeat(5),
          hidden: false,
        },
        problems: { name: "taken", description: "long" },
      },
    },
  },
  play: async ({ canvasElement }) => {
    const dialog = topmost(canvasElement);
    await expect(
      dialog.getByText("So heißt schon ein anderer Verteiler."),
    ).toBeVisible();
    await expect(dialog.getByText("Höchstens 200 Zeichen.")).toBeVisible();
  },
});

/** The rules of a new Verteiler: "Nie" for every status. */
export const Rules = meta.story({
  args: {
    state: {
      ...chosen,
      dialog: {
        kind: "rules",
        name: "Aktivenpost",
        rules: RULES.map((row) => ({ ...row, rule: "never" })),
      },
    },
  },
  play: async ({ args, canvasElement }) => {
    const dialog = topmost(canvasElement);
    await expect(
      dialog.getByRole("heading", { name: "Regeln für Aktivenpost" }),
    ).toBeVisible();
    const fux = dialog.getByRole("combobox", { name: "Fux" });
    await expect(fux).toHaveDisplayValue("Nie");
    await userEvent.selectOptions(fux, "Immer");
    await expect(args.onRuleChange).toHaveBeenCalledWith("s-fux", "always");
  },
});

/** Saving the rules failed; the editor stays open. */
export const RulesFailed = meta.story({
  args: {
    state: {
      ...chosen,
      dialog: { kind: "rules", name: "Aktivenpost", rules: RULES },
      notice: "failed",
    },
  },
  play: async ({ canvasElement }) => {
    await expect(
      topmost(canvasElement).getByText(/Bitte versuche es erneut/),
    ).toBeVisible();
  },
});

/** The question before deleting names the number of members. */
export const DeleteConfirm = meta.story({
  args: {
    state: {
      ...chosen,
      dialog: { kind: "delete", name: "Aktivenpost", memberCount: 23 },
    },
  },
  play: async ({ args }) => {
    const [dialog] = await screen.findAllByRole("alertdialog");
    const question = within(dialog as HTMLElement);
    await expect(
      question.getByText(/„Aktivenpost“ hat 23 Mitglieder\./),
    ).toBeVisible();
    await userEvent.click(question.getByRole("button", { name: "Löschen" }));
    await expect(args.onDialogSubmit).toHaveBeenCalled();
  },
});

/** There is no Verteiler yet. */
export const Empty = meta.story({
  args: { state: { ...loaded, list: { kind: "empty" } } },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Noch keine Verteiler")[0]).toBeVisible();
  },
});

/** There is no Verteiler yet, and the user cannot create one. */
export const EmptyReadOnly = meta.story({
  args: { state: { ...loaded, access: "view", list: { kind: "empty" } } },
  play: async ({ canvas }) => {
    await expect(
      canvas.queryByRole("button", { name: "Verteiler anlegen" }),
    ).toBeNull();
  },
});

export const Loading = meta.story({
  args: { state: { ...loaded, list: { kind: "loading" } } },
});

export const Failed = meta.story({
  args: { state: { ...loaded, list: { kind: "failed" } } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Die Verteiler konnten nicht geladen werden.")[0],
    ).toBeVisible();
  },
});
