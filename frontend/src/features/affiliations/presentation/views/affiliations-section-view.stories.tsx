import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type AffiliationsSectionState,
  AffiliationsSectionView,
} from "./affiliations-section-view";

type Loaded = Extract<AffiliationsSectionState["section"], { kind: "loaded" }>;

const loaded: Loaded = {
  kind: "loaded",
  affiliations: [
    {
      id: "a-1",
      name: "AV Alania Bonn",
      period: { kind: "range", from: "WS 2010/11", to: "SoSe 2013" },
      status: "former",
      steps: [
        { semester: "WS 2010/11", title: "Rezeption" },
        { semester: "WS 2011/12", title: "Burschung" },
        { semester: "WS 2011/12", title: "Bandverleihung" },
        {
          semester: "WS 2012/13",
          title: "Consenior",
          note: "Im Jubiläumssemester",
        },
      ],
      mark: {
        kind: "band",
        href: "#alania",
        parts: [
          { units: 9, colour: "#1f7a3a" },
          { units: 9, colour: "#ffffff" },
          { units: 9, colour: "#c8102e" },
        ],
        text: "Grün, Weiß, Rot",
      },
    },
    {
      id: "a-2",
      name: "Ortszirkel Kleeblatt Bonn",
      period: { kind: "since", semester: "SoSe 2021" },
      status: "current",
      steps: [{ semester: "SoSe 2021", title: "Beitritt" }],
      mark: { kind: "colourless", href: "#kleeblatt" },
    },
    {
      id: "a-3",
      name: "KStV Askania-Burgundia Bonn",
      period: { kind: "until", semester: "WS 1998/99" },
      status: "former",
      steps: [],
      mark: { kind: "colourless", href: "#askania" },
    },
  ],
  isEditable: false,
};

const viewing: AffiliationsSectionState = {
  section: loaded,
  dialog: { kind: "closed" },
  toast: { kind: "none" },
};

const editing: AffiliationsSectionState = {
  ...viewing,
  section: { ...loaded, isEditable: true },
};

const meta = preview.meta({
  title: "Features/Affiliations/ProfileSection",
  component: AffiliationsSectionView,
  parameters: {
    layout: "padded",
    overlay: true,
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: viewing,
    onAdd: fn(),
    onEdit: fn(),
    onRemoveConfirm: fn(),
    onRemoveCancel: fn(),
    editorActions: {
      onOrganizationChange: fn(),
      onStepChange: fn(),
      onNoteShow: fn(),
      onStepAdd: fn(),
      onStepRemove: fn(),
      onEndedChange: fn(),
      onEndChange: fn(),
      onRemove: fn(),
      onSubmit: fn(),
      onClose: fn(),
    },
  },
});

export const Viewing = meta.story({
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("link", { name: "AV Alania Bonn" })[0],
    ).toHaveAttribute("href", "#alania");
    await expect(
      canvas.getAllByRole("img", { name: "Grün, Weiß, Rot" })[0],
    ).toBeVisible();
    await expect(
      canvas.queryAllByRole("button", { name: /Hinzufügen|Bearbeiten/ }),
    ).toHaveLength(0);
    for (const period of [
      "WS 2010/11 – SoSe 2013",
      "seit SoSe 2021",
      "bis WS 1998/99",
    ]) {
      await expect(canvas.getAllByText(period)[0]).toBeVisible();
    }
    await expect(
      canvas.getAllByText("ehemalig"),
      "Two of them, in both themes.",
    ).toHaveLength(4);
    await expect(
      canvas.getAllByRole("definition").map((step) => step.textContent),
    ).toEqual(
      ["light", "dark"].flatMap(() => [
        "Rezeption",
        "Burschung",
        "Bandverleihung",
        "ConseniorIm Jubiläumssemester",
        "Beitritt",
      ]),
    );
  },
});

export const WithoutTheRegister = meta.story({
  args: {
    state: {
      ...viewing,
      section: {
        ...loaded,
        affiliations: loaded.affiliations.map((affiliation) => ({
          ...affiliation,
          mark: { ...affiliation.mark, href: undefined },
        })),
      },
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("AV Alania Bonn")[0]).toBeVisible();
    await expect(canvas.queryAllByRole("link")).toHaveLength(0);
  },
});

export const Editing = meta.story({
  args: { state: editing },
  play: async ({ args, canvas }) => {
    const [add] = canvas.getAllByRole("button", { name: "Hinzufügen" });
    await userEvent.click(add as HTMLElement);
    await expect(args.onAdd).toHaveBeenCalledTimes(1);
    const [edit] = canvas.getAllByRole("button", {
      name: "Bearbeiten: Ortszirkel Kleeblatt Bonn",
    });
    await userEvent.click(edit as HTMLElement);
    await expect(args.onEdit).toHaveBeenCalledWith("a-2");
  },
});

export const Empty = meta.story({
  args: {
    state: {
      ...editing,
      section: { ...loaded, affiliations: [], isEditable: true },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Noch keine weiteren Mitgliedschaften.")[0],
    ).toBeVisible();
  },
});

export const Hidden = meta.story({
  args: { state: { ...viewing, section: { kind: "hidden" } } },
  play: async ({ canvas }) => {
    await expect(
      canvas.queryAllByText("Weitere Mitgliedschaften"),
    ).toHaveLength(0);
  },
});

export const Loading = meta.story({
  args: { state: { ...viewing, section: { kind: "loading" } } },
});

export const Failed = meta.story({
  args: { state: { ...viewing, section: { kind: "failed" } } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText(
        "Die weiteren Mitgliedschaften konnten nicht geladen werden.",
      )[0],
    ).toBeVisible();
  },
});

export const PanelOpen = meta.story({
  args: {
    state: {
      ...editing,
      dialog: {
        kind: "open",
        editor: {
          mode: "new",
          organizationId: "",
          organizationProblem: "none",
          choices: { kind: "loaded", organizations: [] },
          semesters: [],
          steps: [],
          addStepState: "enabled",
          end: { kind: "lasting" },
          notice: "none",
          submitState: "enabled",
        },
      },
    },
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(
      body.getAllByRole("dialog", { name: "Mitgliedschaft hinzufügen" })[0],
    ).toBeVisible();
  },
});

export const Removing = meta.story({
  args: {
    state: {
      ...editing,
      dialog: {
        kind: "removing",
        organization: "AV Alania Bonn",
        confirmState: "enabled",
      },
    },
  },
  play: async ({ args, canvasElement }) => {
    const question = within(
      within(canvasElement.ownerDocument.body)
        .getAllByRole("alertdialog", { name: "Mitgliedschaft löschen?" })
        .at(-1) as HTMLElement,
    );
    await expect(question.getByText(/„AV Alania Bonn“/)).toBeVisible();
    await userEvent.click(question.getByRole("button", { name: "Löschen" }));
    await expect(args.onRemoveConfirm).toHaveBeenCalledTimes(1);
    await userEvent.click(question.getByRole("button", { name: "Abbrechen" }));
    await expect(args.onRemoveCancel).toHaveBeenCalledTimes(1);
  },
});

export const Removed = meta.story({
  args: { state: { ...editing, toast: { kind: "removed", key: 1 } } },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(
      body.getAllByText("Die Mitgliedschaft ist gelöscht.")[0],
    ).toBeVisible();
  },
});

export const Saved = meta.story({
  args: { state: { ...editing, toast: { kind: "saved", key: 1 } } },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(
      body.getAllByText("Die Mitgliedschaft ist gespeichert.")[0],
    ).toBeVisible();
  },
});
