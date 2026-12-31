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
      period: { kind: "since", semester: "WS 2010/11" },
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
      period: { kind: "unknown" },
      steps: [],
      mark: { kind: "colourless", href: "#kleeblatt" },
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
    editorActions: {
      onOrganizationChange: fn(),
      onStepChange: fn(),
      onNoteShow: fn(),
      onStepAdd: fn(),
      onStepRemove: fn(),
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
      canvas.queryAllByRole("button", { name: "Hinzufügen" }),
    ).toHaveLength(0);
    await expect(canvas.getAllByText("seit WS 2010/11")[0]).toBeVisible();
    await expect(
      canvas.getAllByRole("definition").map((step) => step.textContent),
    ).toEqual(
      ["light", "dark"].flatMap(() => [
        "Rezeption",
        "Burschung",
        "Bandverleihung",
        "ConseniorIm Jubiläumssemester",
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
          organizationId: "",
          organizationProblem: "none",
          choices: { kind: "loaded", organizations: [] },
          semesters: [],
          steps: [],
          addStepState: "enabled",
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

export const Saved = meta.story({
  args: { state: { ...editing, toast: { kind: "saved", key: 1 } } },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(
      body.getAllByText("Die Mitgliedschaft ist gespeichert.")[0],
    ).toBeVisible();
  },
});
