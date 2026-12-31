import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type AffiliationProblem,
  type AffiliationsSectionState,
  AffiliationsSectionView,
} from "./affiliations-section-view";

type Loaded = Extract<AffiliationsSectionState["section"], { kind: "loaded" }>;
type Open = Extract<AffiliationsSectionState["dialog"], { kind: "open" }>;

const loaded: Loaded = {
  kind: "loaded",
  affiliations: [
    {
      id: "a-1",
      name: "AV Alania Bonn",
      period: "",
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
      period: "",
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

const open = (
  problem: AffiliationProblem,
  overrides: Partial<Open> = {},
): AffiliationsSectionState => ({
  ...editing,
  dialog: {
    kind: "open",
    organizationId: "",
    choices: {
      kind: "loaded",
      organizations: [
        { id: "o-3", name: "KStV Rheno-Palatia Köln" },
        { id: "o-4", name: "KStV Askania-Burgundia Bonn" },
      ],
    },
    problem,
    submitState: "enabled",
    ...overrides,
  },
});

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
    onOrganizationChange: fn(),
    onSubmit: fn(),
    onClose: fn(),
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
  args: { state: open("none") },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    // The panel of the dark copy opened last, so only it takes input.
    const panel = within(
      body
        .getAllByRole("dialog", { name: "Mitgliedschaft hinzufügen" })
        .at(-1) as HTMLElement,
    );
    const organization = panel.getByRole("combobox", { name: /Korporation/ });
    await userEvent.type(organization, "palatia");
    await userEvent.click(
      await body.findByRole("option", { name: "KStV Rheno-Palatia Köln" }),
    );
    await expect(args.onOrganizationChange).toHaveBeenCalledWith("o-3");
    await userEvent.tab();
    await waitFor(() => expect(body.queryAllByRole("option")).toHaveLength(0));
    await userEvent.click(
      await panel.findByRole("button", { name: "Hinzufügen" }),
    );
    await expect(args.onSubmit).toHaveBeenCalledTimes(1);
  },
});

export const ChoicesLoading = meta.story({
  args: {
    state: open("none", {
      choices: { kind: "loading" },
      submitState: "disabled",
    }),
  },
});

export const ChoicesFailed = meta.story({
  args: {
    state: open("none", {
      choices: { kind: "failed" },
      submitState: "disabled",
    }),
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(
      body.getAllByText("Die Korporationen konnten nicht geladen werden.")[0],
    ).toBeVisible();
  },
});

export const MissingOrganization = meta.story({
  args: { state: open("missing-organization") },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(
      body.getAllByText("Bitte wähle eine Korporation.")[0],
    ).toBeVisible();
  },
});

export const UnknownOrganization = meta.story({
  args: { state: open("unknown-organization") },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(
      body.getAllByText(
        "Diese Korporation gibt es nicht mehr. Bitte wähle eine andere.",
      )[0],
    ).toBeVisible();
  },
});

export const AlreadyAffiliated = meta.story({
  args: { state: open("already-affiliated") },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(
      body.getAllByText("Diese Mitgliedschaft ist schon eingetragen.")[0],
    ).toBeVisible();
  },
});

export const UnknownMember = meta.story({
  args: { state: open("unknown-member", { organizationId: "o-3" }) },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(
      body.getAllByText("Dieses Mitglied gibt es nicht mehr.")[0],
    ).toBeVisible();
  },
});

export const SaveFailed = meta.story({
  args: { state: open("failed", { organizationId: "o-3" }) },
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
      body.getAllByText("Die Mitgliedschaft ist gespeichert.")[0],
    ).toBeVisible();
  },
});
