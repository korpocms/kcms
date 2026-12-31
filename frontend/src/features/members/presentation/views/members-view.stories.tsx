import {
  expect,
  fireEvent,
  fn,
  screen,
  userEvent,
  waitFor,
  within,
} from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { OrgDataSection } from "../../../../design-system/organisms/data-section/org-data-section.tsx";
import {
  type MemberDetailState,
  type MemberStatusSection,
  type MembersState,
  MembersView,
} from "./members-view";

/** A single section as the query search builds it, for the stories. */
/** A sort section as the query search builds it, for the stories. */
function sortSection(ids: readonly string[], selectedId = ids[0] ?? "") {
  return {
    kind: "sort" as const,
    id: "sort" as const,
    selectedId,
    defaultId: ids[0] ?? "",
    isSet: selectedId !== (ids[0] ?? ""),
    onUnset: fn(),
    options: ids.map((option) => ({
      id: option,
      direction: "asc" as const,
      onSelect: fn(),
    })),
    direction: "asc" as const,
    onDirection: fn(),
  };
}

const STATUS_IDS = ["s-1", "s-2", "none"];

const onStatusChange = fn();

/** The status section with the chosen IDs, as the query search builds it. */
function statusSection(
  selectedIds: readonly string[],
  custom?: string,
): MemberStatusSection {
  return {
    kind: "multi",
    id: "status",
    selectedIds,
    defaultIds: STATUS_IDS,
    options: [
      { id: "s-1", label: "Fux", kind: "named" },
      { id: "s-2", label: "Bursch", kind: "named" },
      { id: "none", label: "", kind: "none" },
      ...(custom === undefined
        ? []
        : [{ id: "custom", label: custom, kind: "named" as const }]),
    ],
    onChange: onStatusChange,
  };
}

const loaded: MembersState = {
  search: {
    query: "",
    marks: [],
    problems: [],
    completions: [],
  },
  suggestions: [],
  statusSections: [statusSection(STATUS_IDS)],
  list: {
    kind: "loaded",
    members: [
      {
        id: "m-1",
        name: "Max Muster",
        highlights: [],
        isGuess: false,
        status: { kind: "status", name: "Bursch" },
      },
      {
        id: "m-2",
        name: "Erika Beispiel",
        highlights: [],
        isGuess: false,
        status: { kind: "none" },
      },
    ],
    guesses: "none",
    more: "none",
  },
  sortSection: sortSection(["name", "status"]),
  selectedId: undefined,
  detail: { kind: "none" },
  dialog: { kind: "none" },
  notice: "none",
  toast: { kind: "none" },
  busy: "enabled",
};

const maxMuster: MemberDetailState = {
  kind: "existing",
  id: "1",
  title: "Max Muster",
  firstName: "Max",
  lastName: "Muster",
  status: { kind: "status", name: "Bursch" },
  history: [
    {
      id: "c-1",
      status: { kind: "status", name: "Fux" },
      since: "2020-10-15",
    },
    { id: "c-2", status: { kind: "unknown" }, since: "2021-06-20" },
  ],
  canManageStatusChanges: true,
  leftAt: { kind: "empty" },
  diedAt: { kind: "empty" },
  account: { kind: "account", name: "Max Muster", email: "max@verein.example" },
  fieldGroups: {
    kind: "loaded",
    groups: [
      {
        key: "kartellverband",
        title: "Kartellverband",
        rows: [
          {
            label: "KV-Nummer",
            value: { kind: "value", text: "A123" },
          },
        ],
        links: [
          {
            label: "Profil im KV-Intern",
            href: "https://kv-intern.example/bundesbrueder/A123",
          },
        ],
      },
    ],
  },
};

const meta = preview.meta({
  title: "Features/Members/Members",
  component: MembersView,
  parameters: {
    layout: "fullscreen",
    overlay: true,
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: loaded,
    profileHref: (memberId: string) => `/app/profile/${memberId}`,
    sections: () => null,
    onSelect: fn(),
    onDetailClose: fn(),
    onQueryChange: fn(),
    onQueryCommit: fn(),
    onFilterReset: fn(),
    onLoadMore: fn(),
    onCreate: fn(),
    onEditNames: fn(),
    onDelete: fn(),
    onAddStatusChange: fn(),
    onEditStatusChange: fn(),
    onRemoveStatusChange: fn(),
    onRemoveCorrectedStatusChange: fn(),
    onEditFields: fn(),
    onEditDates: fn(),
    onLeftAtChange: fn(),
    onDiedAtChange: fn(),
    onEditAccount: fn(),
    onAccountChange: fn(),
    onFirstNameChange: fn(),
    onLastNameChange: fn(),
    onStatusChange: fn(),
    onSinceChange: fn(),
    onFieldChange: fn(),
    onDialogSubmit: fn(),
    onDialogClose: fn(),
  },
});

export const NothingSelected = meta.story({
  play: async ({ args, canvas }) => {
    const [member] = canvas.getAllByRole("button", { name: /Max Muster/ });
    await userEvent.click(member);
    await expect(args.onSelect).toHaveBeenCalledWith("m-1");
    const [filter] = canvas.getAllByRole("button", { name: /^Filter/ });
    await userEvent.click(filter);
    await userEvent.click(
      await within(
        await screen.findByRole("dialog", { name: "Filter" }),
      ).findByRole("button", { name: /^Status/ }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "nur Bursch" }),
    );
    await expect(onStatusChange).toHaveBeenLastCalledWith(["s-2"]);
    // Typing waits until the filter has closed and given the focus back;
    // until then it would take the letter.
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "nur Bursch" })).toBeNull(),
    );
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(filter).toHaveFocus());
    const [field] = canvas.getAllByRole("combobox", {
      name: "Mitglieder durchsuchen",
    });
    await userEvent.type(field as HTMLElement, "W");
    await expect(args.onQueryChange).toHaveBeenCalledWith("W");
  },
});

/** The section of another feature stands below the data record. */
export const WithSections = meta.story({
  args: {
    state: { ...loaded, selectedId: "m-1", detail: maxMuster },
    sections: (memberId) => (
      <OrgDataSection
        title="Weitere Mitgliedschaften"
        rows={[{ label: "Mitglied", value: memberId }]}
      />
    ),
  },
  play: async () => {
    await expect(
      (await screen.findAllByText("Weitere Mitgliedschaften"))[0],
    ).toBeVisible();
    await expect(screen.getAllByText("1")[0]).toBeVisible();
  },
});

/**
 * A query whose status shows as a tag, with the matched parts of the
 * names emphasised and more members to load.
 */
export const Searched = meta.story({
  args: {
    state: {
      ...loaded,
      search: {
        query: "Mu",
        marks: [],
        problems: [],
        completions: [],
      },
      statusSections: [statusSection(["s-2"])],
      list: {
        kind: "loaded",
        members: [
          {
            id: "m-1",
            name: "Max Muster",
            highlights: [[4, 6]],
            isGuess: false,
            status: { kind: "status", name: "Bursch" },
          },
          {
            id: "m-3",
            name: "Moritz Mustermann",
            highlights: [[7, 9]],
            isGuess: false,
            status: { kind: "status", name: "Bursch" },
          },
        ],
        guesses: "none",
        more: "available",
      },
    },
  },
  play: async ({ args, canvas }) => {
    await expect(
      canvas.getAllByRole("button", { name: "Status: Bursch, Status ändern" }),
    ).not.toHaveLength(0);
    await expect(
      canvas.getAllByText("Mu", { selector: "mark" }).length,
    ).toBeGreaterThan(0);
    const [more] = canvas.getAllByRole("button", { name: "Weitere laden" });
    await userEvent.click(more as HTMLElement);
    await expect(args.onLoadMore).toHaveBeenCalledTimes(1);
    const [filter] = canvas.getAllByRole("button", { name: /^Filter \(1\)/ });
    await userEvent.click(filter as HTMLElement);
    await userEvent.click(
      await screen.findByRole("button", { name: "Filter zurücksetzen" }),
    );
    await expect(args.onFilterReset).toHaveBeenCalledTimes(1);
    await userEvent.keyboard("{Escape}");
  },
});

/**
 * Members found only because their names are written or sound like the
 * query: the list says so once and marks the guessed parts with the
 * guess look instead of the tint (PRD 011).
 */
export const Guessed = meta.story({
  args: {
    state: {
      ...loaded,
      search: {
        query: "Mayr",
        marks: [],
        problems: [],
        completions: [],
      },
      list: {
        kind: "loaded",
        members: [
          {
            id: "m-4",
            name: "Fritz Meyer",
            highlights: [[6, 11]],
            isGuess: true,
            status: { kind: "status", name: "Bursch" },
          },
          {
            id: "m-5",
            name: "Hans Maier",
            highlights: [[5, 10]],
            isGuess: true,
            status: { kind: "status", name: "Fux" },
          },
        ],
        guesses: "some",
        more: "none",
      },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Ähnlich geschrieben oder gesprochen").length,
    ).toBeGreaterThan(0);
    await expect(
      canvas.getAllByText("Meyer", { selector: "mark" }).length,
    ).toBeGreaterThan(0);
  },
});

/**
 * A keyword this list does not have: a red tag that does not
 * apply, while the rest still searches; the tag offers the list's
 * filters.
 */
export const PartNotApplied = meta.story({
  args: {
    state: {
      ...loaded,
      search: {
        query: "Weber",
        marks: [],
        problems: [
          {
            id: "6-notAllowedInView",
            part: "semester:WS24",
            code: "notAllowedInView",
            keyword: "semester",
            value: "WS24",
            offers: "keywords",
            fixes: [
              { id: "status:", label: "status:", onSelect: fn() },
              { id: "sort:", label: "sort:", onSelect: fn() },
            ],
            onRemove: fn(),
          },
        ],
        completions: [],
      },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("button", {
        name: "semester:WS24 entfernen, wird nicht angewendet",
      }).length,
    ).toBeGreaterThan(0);
    await expect(
      canvas.getAllByText("semester: gibt es auf dieser Seite nicht.").length,
    ).toBeGreaterThan(0);
  },
});

/**
 * A query no member matches; a status filter the menu cannot show,
 * such as -status:Fux, is a tag and one option with its text.
 */
export const NothingFound = meta.story({
  args: {
    state: {
      ...loaded,
      search: {
        query: "Zebra",
        marks: [],
        problems: [],
        completions: [],
      },
      statusSections: [statusSection(["custom"], "-Fux")],
      list: { kind: "nothing-found" },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Keine Mitglieder gefunden.").length,
    ).toBeGreaterThan(0);
    const [filter] = canvas.getAllByRole("button", { name: /^Filter \(1\)/ });
    await userEvent.click(filter as HTMLElement);
    await userEvent.click(
      await within(
        await screen.findByRole("dialog", { name: "Filter" }),
      ).findByRole("button", { name: /^Status/ }),
    );
    await expect(
      await screen.findByRole("checkbox", { name: "-Fux" }),
    ).toBeChecked();
    await userEvent.keyboard("{Escape}");
  },
});

export const Loading = meta.story({
  args: { state: { ...loaded, list: { kind: "loading" } } },
});

export const DataRecord = meta.story({
  args: {
    state: {
      ...loaded,
      selectedId: "m-1",
      toast: { kind: "saved", key: 1 },
      detail: maxMuster,
    },
  },
  play: async ({ args, canvasElement }) => {
    await screen.findAllByRole("dialog");
    const panel = topmost(canvasElement);
    await expect(
      panel.getByRole("heading", { name: "Max Muster" }),
    ).toBeVisible();
    const actions = panel.getByRole("button", {
      name: "Aktionen für Fux seit 2020-10-15",
    });
    await userEvent.click(actions);
    let menu = await screen.findByRole("menu");
    await userEvent.click(
      within(menu).getByRole("menuitem", { name: "Bearbeiten" }),
    );
    await expect(args.onEditStatusChange).toHaveBeenCalledWith("c-1");
    await waitFor(() =>
      expect(screen.queryByRole("menu")).not.toBeInTheDocument(),
    );
    await userEvent.click(actions);
    menu = await screen.findByRole("menu");
    await userEvent.click(
      within(menu).getByRole("menuitem", { name: "Entfernen" }),
    );
    await expect(args.onRemoveStatusChange).toHaveBeenCalledWith("c-1");
    await waitFor(() =>
      expect(screen.queryByRole("menu")).not.toBeInTheDocument(),
    );
    await userEvent.click(
      panel.getByRole("button", { name: "Aktionen für Max Muster" }),
    );
    menu = await screen.findByRole("menu");
    await userEvent.click(
      within(menu).getByRole("menuitem", { name: "Löschen" }),
    );
    await expect(args.onDelete).toHaveBeenCalledTimes(1);
    const heading = panel.getByRole("heading", { name: "Kartellverband" });
    const section = heading.closest("section");
    await expect(section).not.toBeNull();
    await userEvent.click(
      within(section as HTMLElement).getByRole("button", {
        name: "Bearbeiten",
      }),
    );
    await expect(args.onEditFields).toHaveBeenCalledWith("kartellverband");
  },
});

export const WithoutStatusPermissions = meta.story({
  args: {
    state: {
      ...loaded,
      selectedId: "m-1",
      detail: {
        ...maxMuster,
        canManageStatusChanges: false,
      },
    },
  },
  play: async () => {
    await expect(
      screen.queryAllByRole("button", { name: /^Aktionen für Fux/ }),
    ).toHaveLength(0);
    await expect(
      screen.queryAllByRole("button", { name: "Status eintragen" }),
    ).toHaveLength(0);
  },
});

export const EmptyField = meta.story({
  args: {
    state: {
      ...loaded,
      selectedId: "m-1",
      detail: {
        ...maxMuster,
        fieldGroups: {
          kind: "loaded",
          groups: [
            {
              key: "kartellverband",
              title: "Kartellverband",
              rows: [{ label: "KV-Nummer", value: { kind: "empty" } }],
              links: [],
            },
          ],
        },
      },
    },
  },
});

export const RenameDialog = meta.story({
  args: {
    state: {
      ...loaded,
      selectedId: "m-1",
      detail: maxMuster,
      dialog: {
        kind: "rename",
        form: { firstName: "Max", lastName: "", problem: "missing" },
      },
    },
  },
});

export const CreateDialog = meta.story({
  args: {
    state: {
      ...loaded,
      notice: "failed",
      dialog: {
        kind: "create",
        form: { firstName: "", lastName: "", problem: "none" },
        status: {
          statusOptions: [
            { value: "s-1", label: "Fux" },
            { value: "s-2", label: "Bursch" },
          ],
          statusId: "s-1",
          since: "",
          sinceProblem: "none",
        },
      },
    },
  },
});

export const StatusDialog = meta.story({
  args: {
    state: {
      ...loaded,
      selectedId: "m-1",
      detail: maxMuster,
      busy: "pending",
      dialog: {
        kind: "status",
        mode: "new",
        canRemove: true,
        statusOptions: [
          { value: "s-1", label: "Fux" },
          { value: "s-2", label: "Bursch" },
        ],
        statusId: "s-2",
        since: "2021-06",
        sinceProblem: "invalid",
      },
    },
  },
});

export const CorrectStatusDialog = meta.story({
  args: {
    state: {
      ...loaded,
      selectedId: "m-1",
      detail: maxMuster,
      dialog: {
        kind: "status",
        mode: "correct",
        canRemove: true,
        statusOptions: [
          { value: "s-1", label: "Fux" },
          { value: "s-2", label: "Bursch" },
        ],
        statusId: "s-1",
        since: "2020-10-15",
        sinceProblem: "none",
      },
    },
  },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    // Each theme copy holds a dialog; only the topmost one takes input.
    await body.findAllByRole("dialog");
    const remove = body.getAllByRole("button", { name: "Entfernen" }).at(-1);
    await userEvent.click(remove as HTMLElement);
    await expect(args.onRemoveCorrectedStatusChange).toHaveBeenCalledTimes(1);
  },
});

export const FieldsDialog = meta.story({
  args: {
    state: {
      ...loaded,
      selectedId: "m-1",
      detail: maxMuster,
      notice: "refused",
      dialog: {
        kind: "fields",
        title: "Kartellverband",
        presentation: "dialog",
        fields: [
          {
            key: "kvNumber",
            label: "KV-Nummer",
            value: "a12345",
            hint: "Ein Großbuchstabe und eine Zahl mit 1 bis 4 Ziffern, zum Beispiel A123.",
            problem: "too-long",
          },
        ],
      },
    },
  },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const [save] = body.getAllByRole("button", { name: "Speichern" });
    await userEvent.click(save);
    await expect(args.onDialogSubmit).toHaveBeenCalledTimes(1);
  },
});

export const AccountDialog = meta.story({
  args: {
    state: {
      ...loaded,
      selectedId: "m-1",
      detail: { ...maxMuster, account: { kind: "none" } },
      notice: "refused",
      dialog: {
        kind: "account",
        choices: [
          { kind: "none", value: "" },
          {
            kind: "account",
            value: "u-1",
            name: "Max Muster",
            email: "max@verein.example",
          },
          {
            kind: "account",
            value: "u-2",
            name: "Webmaster",
            email: "web@verein.example",
          },
        ],
        accountId: "",
      },
    },
  },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const [select] = body.getAllByRole("combobox", { name: "Konto" });
    await userEvent.selectOptions(select as HTMLElement, "u-2");
    await expect(args.onAccountChange).toHaveBeenCalledWith("u-2");
  },
});

export const DatesDialog = meta.story({
  args: {
    state: {
      ...loaded,
      selectedId: "m-1",
      detail: { ...maxMuster, diedAt: { kind: "date", date: "2024-03-12" } },
      dialog: {
        kind: "dates",
        leftAt: "2023-13-01",
        diedAt: "2024-03-12",
        leftAtProblem: "invalid",
        diedAtProblem: "none",
      },
    },
  },
  play: async ({ args, canvasElement }) => {
    const left = topmost(canvasElement).getByRole("textbox", {
      name: "Ausgetreten am (JJJJ-MM-TT)",
    });
    await expect(left).toHaveAttribute("aria-invalid", "true");
    // Each theme copy stacks this dialog over its record panel, and the
    // two stacks pull the focus from each other, so the story changes the
    // field without typing into it.
    fireEvent.change(left, { target: { value: "2023-12-01" } });
    await expect(args.onLeftAtChange).toHaveBeenCalledWith("2023-12-01");
  },
});

export const Empty = meta.story({
  args: { state: { ...loaded, list: { kind: "empty" } } },
  play: async ({ args, canvas }) => {
    const buttons = canvas.getAllByRole("button", { name: "Mitglied anlegen" });
    await userEvent.click(buttons[buttons.length - 1] as HTMLElement);
    await expect(args.onCreate).toHaveBeenCalledTimes(1);
  },
});

export const LongFieldsPanel = meta.story({
  args: {
    state: {
      ...loaded,
      selectedId: "m-1",
      detail: maxMuster,
      dialog: {
        kind: "fields",
        title: "Kontakt",
        presentation: "side-panel",
        fields: [
          "Straße",
          "PLZ",
          "Ort",
          "Land",
          "Telefon",
          "Mobil",
          "E-Mail",
        ].map((label) => ({
          key: label,
          label,
          value: "",
          hint: undefined,
          problem: "none" as const,
        })),
      },
    },
  },
});

export const DeleteConfirm = meta.story({
  args: {
    state: {
      ...loaded,
      selectedId: "m-1",
      detail: maxMuster,
      dialog: { kind: "delete", name: "Max Muster" },
    },
  },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    // The danger zone behind the dialog has a Löschen button too.
    const [dialog] = await body.findAllByRole("alertdialog");
    await userEvent.click(
      within(dialog as HTMLElement).getByRole("button", { name: "Löschen" }),
    );
    await expect(args.onDialogSubmit).toHaveBeenCalledTimes(1);
  },
});

export const RemoveStatusConfirm = meta.story({
  args: {
    state: {
      ...loaded,
      selectedId: "m-1",
      detail: maxMuster,
      busy: "pending",
      dialog: {
        kind: "remove-status",
        status: { kind: "status", name: "Fux" },
        since: "2020-10-15",
      },
    },
  },
});

export const Deleted = meta.story({
  args: { state: { ...loaded, toast: { kind: "deleted", key: 1 } } },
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

export const DetailLoading = meta.story({
  args: {
    state: {
      ...loaded,
      detail: { ...maxMuster, fieldGroups: { kind: "loading" } },
    },
  },
});

function topmost(canvasElement: HTMLElement): ReturnType<typeof within> {
  const body = canvasElement.ownerDocument.body;
  return within(within(body).queryAllByRole("dialog").at(-1) ?? body);
}
