import { expect, fn, screen, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type AddCandidate,
  type ManageListsMember,
  type ManageListsRecord,
  type ManageListsRow,
  type ManageListsState,
  ManageListsView,
  type PositionOption,
  type PositionRuleRow,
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

const POSITIONS: readonly PositionOption[] = [
  { id: "p-senior", name: "Senior" },
  { id: "p-fm", name: "Fuchsmajor" },
  { id: "p-hauswart", name: "Hauswart" },
];

const POSITION_RULES: readonly PositionRuleRow[] = [
  { key: "p-fm", positionId: "p-fm", rule: "always" },
];

const MEMBERS: readonly ManageListsMember[] = [
  {
    id: "m-bernd",
    name: "Bernd Bauer",
    status: text("Alter Herr"),
    reason: { kind: "own_choice" },
    removal: "none",
  },
  {
    id: "m-moritz",
    name: "Moritz Fischer",
    status: text("Inaktiver"),
    reason: { kind: "position", name: "Fuchsmajor" },
    removal: "none",
  },
  {
    id: "m-felix",
    name: "Felix Neumann",
    status: text("Fux"),
    reason: { kind: "status", name: "Fux" },
    removal: "none",
  },
  {
    id: "m-karla",
    name: "Karla Seidel",
    status: text("Gattin"),
    reason: { kind: "by_hand" },
    removal: "none",
  },
];

const AKTIVENPOST: ManageListsRecord = {
  name: "Aktivenpost",
  description: text("Neuigkeiten aus dem Alltag der Aktivitas."),
  profile: "shown",
  memberCount: 23,
  rules: RULES,
  positionRules: [{ positionId: "p-fm", name: "Fuchsmajor", rule: "always" }],
  positions: POSITIONS,
  members: { kind: "some", rows: MEMBERS, more: "none" },
  adding: "hidden",
};

/** Aktivenpost for whoever adds members by hand. */
const WITH_REMOVAL: ManageListsRecord = {
  ...AKTIVENPOST,
  members: {
    kind: "some",
    rows: MEMBERS.map((member) =>
      member.reason.kind === "by_hand"
        ? { ...member, removal: "offered" }
        : member,
    ),
    more: "none",
  },
  adding: "offered",
};

const CANDIDATES: readonly AddCandidate[] = [
  { id: "m-erika", name: "Erika Mustermann", status: text("Gattin") },
  { id: "m-jose", name: "Josefine Groß", status: text("Gattin") },
  { id: "m-ohne", name: "Karl Kunz", status: EMPTY },
];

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
    onAddMembers: fn(),
    onAddQueryChange: fn(),
    onAddChosenChange: fn(),
    onRemoveMember: fn(),
    onSettingsChange: fn(),
    onRuleChange: fn(),
    onPositionRuleAdd: fn(),
    onPositionRuleChange: fn(),
    onPositionRuleRemove: fn(),
    onMoreMembers: fn(),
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

/** The chosen Verteiler beside the list: settings, rules, and members. */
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
    const members = within(panel.getByRole("list", { name: "Mitglieder" }));
    for (const reason of [
      "Selbst angemeldet",
      "Amt Fuchsmajor",
      "Status Fux",
      "Von Hand hinzugefügt",
    ]) {
      await expect(
        members.getByText(reason, { exact: false }),
      ).toBeInTheDocument();
    }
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

/** A long list shows its first members and a button for more. */
export const DetailManyMembers = meta.story({
  args: {
    state: {
      ...chosen,
      detail: {
        kind: "loaded",
        record: {
          ...AKTIVENPOST,
          memberCount: 130,
          members: {
            kind: "some",
            more: "available",
            rows: Array.from({ length: 100 }, (_, index) => ({
              id: `m-${index}`,
              name: `Bundesbruder ${index + 1}`,
              status: index === 0 ? EMPTY : text("Bursch"),
              reason: { kind: "status" as const, name: "Bursch" },
              removal: "none",
            })),
          },
        },
      },
    },
  },
  play: async ({ args, canvasElement }) => {
    await screen.findAllByRole("dialog");
    await userEvent.click(
      topmost(canvasElement).getByRole("button", { name: "Weitere anzeigen" }),
    );
    await expect(args.onMoreMembers).toHaveBeenCalled();
  },
});

/** Nobody is on it, and no position has a rule. */
export const DetailWithoutMembers = meta.story({
  args: {
    state: {
      ...chosen,
      detail: {
        kind: "loaded",
        record: {
          ...AKTIVENPOST,
          memberCount: 0,
          positionRules: [],
          members: { kind: "empty" },
        },
      },
    },
  },
  play: async ({ canvasElement }) => {
    await screen.findAllByRole("dialog");
    const panel = topmost(canvasElement);
    await expect(
      panel.getByText("Niemand ist auf diesem Verteiler."),
    ).toBeVisible();
    await expect(
      panel.getByText("Kein Amt hat eine eigene Regel."),
    ).toBeVisible();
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
    await expect(
      panel.queryByRole("button", { name: "Aktionen für Aktivenpost" }),
    ).toBeNull();
    await expect(
      panel.queryByRole("button", { name: "Hinzufügen" }),
    ).toBeNull();
    await expect(panel.queryByRole("button", { name: /^Aktionen/ })).toBeNull();
    await expect(
      canvas.queryByRole("button", { name: "Verteiler anlegen" }),
    ).toBeNull();
  },
});

/**
 * Whoever may only add members by hand does so, and removes those added,
 * but changes nothing else.
 */
export const MembersOnly = meta.story({
  args: {
    state: {
      ...chosen,
      access: "view",
      detail: { kind: "loaded", record: WITH_REMOVAL },
    },
  },
  play: async ({ args, canvasElement }) => {
    await screen.findAllByRole("dialog");
    const panel = topmost(canvasElement);
    await expect(
      panel.queryByRole("button", { name: "Bearbeiten" }),
    ).toBeNull();
    await expect(
      panel.queryByRole("button", { name: "Aktionen für Aktivenpost" }),
    ).toBeNull();
    await expect(
      panel.getAllByRole("button", { name: /^Aktionen/ }),
    ).toHaveLength(1);
    await userEvent.click(
      panel.getByRole("button", { name: "Aktionen für Karla Seidel" }),
    );
    const menu = await screen.findByRole("menu");
    await userEvent.click(
      within(menu).getByRole("menuitem", { name: "Entfernen" }),
    );
    await expect(args.onRemoveMember).toHaveBeenCalledWith("m-karla");
    await userEvent.click(panel.getByRole("button", { name: "Hinzufügen" }));
    await expect(args.onAddMembers).toHaveBeenCalled();
  },
});

/** No status and no position has the rule "Von Hand". */
export const NobodyByHand = meta.story({
  args: {
    state: {
      ...chosen,
      detail: { kind: "loaded", record: { ...AKTIVENPOST, adding: "no-rule" } },
    },
  },
  play: async ({ canvasElement }) => {
    await screen.findAllByRole("dialog");
    const panel = topmost(canvasElement);
    await expect(
      panel.getByText(/nur, wenn ein Status oder Amt die Regel „Von Hand“ hat/),
    ).toBeInTheDocument();
    await expect(
      panel.queryByRole("button", { name: "Hinzufügen" }),
    ).toBeNull();
  },
});

/** The rule "Von Hand" applies to nobody, and nobody is on the Verteiler. */
export const NobodyWithRule = meta.story({
  args: {
    state: {
      ...chosen,
      detail: {
        kind: "loaded",
        record: {
          ...AKTIVENPOST,
          memberCount: 0,
          members: { kind: "empty" },
          adding: "nobody-with-rule",
        },
      },
    },
  },
  play: async ({ canvasElement }) => {
    await screen.findAllByRole("dialog");
    await expect(
      topmost(canvasElement).getByText(
        /^Niemand ist auf diesem Verteiler\. .*für niemanden die Regel/,
      ),
    ).toBeInTheDocument();
  },
});

/** Everyone with the rule "Von Hand" is on the Verteiler. */
export const EverybodyAdded = meta.story({
  args: {
    state: {
      ...chosen,
      detail: {
        kind: "loaded",
        record: { ...WITH_REMOVAL, adding: "nobody-left" },
      },
    },
  },
  play: async ({ canvasElement }) => {
    await screen.findAllByRole("dialog");
    await expect(
      topmost(canvasElement).getByText(/sind schon auf diesem Verteiler\./),
    ).toBeInTheDocument();
  },
});

/** Removing was refused because the rules changed; the list is current. */
export const RemoveRefused = meta.story({
  args: {
    state: {
      ...chosen,
      detail: { kind: "loaded", record: WITH_REMOVAL },
      notice: "not-by-hand",
    },
  },
  play: async ({ canvasElement }) => {
    await screen.findAllByRole("dialog");
    await expect(
      topmost(canvasElement).getByText(/Regeln haben sich inzwischen geändert/),
    ).toBeVisible();
  },
});

/** The members who can be added, one of them chosen. */
export const AddMembers = meta.story({
  args: {
    state: {
      ...chosen,
      detail: { kind: "loaded", record: WITH_REMOVAL },
      dialog: {
        kind: "add",
        name: "Aktivenpost",
        query: "",
        candidates: CANDIDATES,
        chosen: ["m-erika"],
      },
    },
  },
  play: async ({ args, canvasElement }) => {
    const dialog = topmost(canvasElement);
    await expect(
      dialog.getByRole("heading", { name: "Mitglieder hinzufügen" }),
    ).toBeVisible();
    await userEvent.type(
      dialog.getByRole("searchbox", { name: "Name suchen" }),
      "k",
    );
    await expect(args.onAddQueryChange).toHaveBeenCalledWith("k");
    await userEvent.click(dialog.getByRole("checkbox", { name: "Karl Kunz" }));
    await expect(args.onAddChosenChange).toHaveBeenCalledWith([
      "m-erika",
      "m-ohne",
    ]);
    await userEvent.click(dialog.getByRole("button", { name: "1 hinzufügen" }));
    await expect(args.onDialogSubmit).toHaveBeenCalled();
  },
});

/** Nobody fits the search, and nobody is chosen. */
export const AddNobodyFound = meta.story({
  args: {
    state: {
      ...chosen,
      detail: { kind: "loaded", record: WITH_REMOVAL },
      dialog: {
        kind: "add",
        name: "Aktivenpost",
        query: "xyz",
        candidates: [],
        chosen: [],
      },
    },
  },
  play: async ({ canvasElement }) => {
    const dialog = topmost(canvasElement);
    await expect(dialog.getByText("Niemand gefunden.")).toBeVisible();
    await expect(
      dialog.getByRole("button", { name: "Hinzufügen" }),
    ).toBeDisabled();
  },
});

/** The rules changed while the dialog was open. */
export const AddRefused = meta.story({
  args: {
    state: {
      ...chosen,
      detail: { kind: "loaded", record: WITH_REMOVAL },
      dialog: {
        kind: "add",
        name: "Aktivenpost",
        query: "",
        candidates: CANDIDATES.slice(1),
        chosen: [],
      },
      notice: "not-by-hand",
    },
  },
  play: async ({ canvasElement }) => {
    await expect(
      topmost(canvasElement).getByText(/Regeln haben sich inzwischen geändert/),
    ).toBeVisible();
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
      detail: {
        kind: "loaded",
        record: { ...AKTIVENPOST, rules: [], positionRules: [], positions: [] },
      },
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
        positionRules: [],
        positions: POSITIONS,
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
    await expect(
      dialog.getByText(/zählt die festeste in dieser Reihenfolge/),
    ).toBeVisible();
    await userEvent.click(
      dialog.getByRole("button", { name: "Regel für ein Amt hinzufügen" }),
    );
    await expect(args.onPositionRuleAdd).toHaveBeenCalled();
  },
});

/** Two positions have rules; each is offered only in its own row. */
export const RulesForPositions = meta.story({
  args: {
    state: {
      ...chosen,
      dialog: {
        kind: "rules",
        name: "Aktivenpost",
        rules: RULES,
        positionRules: [
          ...POSITION_RULES,
          { key: "added-0", positionId: "p-senior", rule: "by_hand" },
        ],
        positions: POSITIONS,
      },
    },
  },
  play: async ({ args, canvasElement }) => {
    const dialog = topmost(canvasElement);
    const [position] = dialog.getAllByRole("combobox", { name: "Amt" });
    await expect(position).toHaveDisplayValue("Fuchsmajor");
    await expect(
      within(position as HTMLElement).queryByRole("option", { name: "Senior" }),
    ).toBeNull();
    await userEvent.selectOptions(position as HTMLElement, "Hauswart");
    await expect(args.onPositionRuleChange).toHaveBeenCalledWith("p-fm", {
      positionId: "p-hauswart",
    });
    const [rule] = dialog.getAllByRole("combobox", { name: "Regel" });
    await expect(
      within(rule as HTMLElement).queryByRole("option", { name: "Nie" }),
    ).toBeNull();
    await userEvent.selectOptions(rule as HTMLElement, "Abmeldbar");
    await expect(args.onPositionRuleChange).toHaveBeenCalledWith("p-fm", {
      rule: "opt_out",
    });
    await userEvent.click(
      dialog.getByRole("button", { name: "Regel für Senior entfernen" }),
    );
    await expect(args.onPositionRuleRemove).toHaveBeenCalledWith("added-0");
  },
});

/** Saving the rules failed; the editor stays open. */
export const RulesFailed = meta.story({
  args: {
    state: {
      ...chosen,
      dialog: {
        kind: "rules",
        name: "Aktivenpost",
        rules: RULES,
        positionRules: POSITION_RULES,
        positions: POSITIONS,
      },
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
