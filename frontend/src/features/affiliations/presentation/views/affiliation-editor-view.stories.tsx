import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type AffiliationEditorState,
  AffiliationEditorView,
  type StepRow,
} from "./affiliation-editor-view";

const step = (position: number, overrides: Partial<StepRow> = {}): StepRow => ({
  key: `step-${position}`,
  name:
    overrides.title === undefined
      ? { kind: "untitled", position }
      : { kind: "titled", title: overrides.title },
  semesterId: "",
  semesterProblem: "none",
  title: "",
  titleProblem: "none",
  note: { kind: "hidden" },
  ...overrides,
});

const empty: AffiliationEditorState = {
  mode: "new",
  organizationId: "",
  organizationProblem: "none",
  choices: {
    kind: "loaded",
    organizations: [
      { id: "o-3", name: "KStV Rheno-Palatia Köln" },
      { id: "o-4", name: "KStV Askania-Burgundia Bonn" },
    ],
  },
  semesters: [
    { id: "2024S", name: "SoSe 2024" },
    { id: "2020S", name: "SoSe 2020" },
    { id: "2016W", name: "WS 2016/17" },
    { id: "2016S", name: "SoSe 2016" },
    { id: "2014W", name: "WS 2014/15" },
  ],
  steps: [step(1)],
  addStepState: "enabled",
  end: { kind: "lasting" },
  notice: "none",
  submitState: "enabled",
};

const filled: AffiliationEditorState = {
  ...empty,
  organizationId: "o-3",
  steps: [
    step(1, { semesterId: "2014W", title: "Rezeption" }),
    step(2, { semesterId: "2016S", title: "Burschung" }),
    step(3, {
      semesterId: "2016W",
      title: "Consenior",
      note: { kind: "shown", text: "Im Jubiläumssemester", problem: "none" },
    }),
    step(4, { semesterId: "2020S", title: "Philistrierung" }),
  ],
};

const editing: AffiliationEditorState = {
  ...filled,
  mode: "edit",
  end: { kind: "ended", semesterId: "2024S", problem: "none" },
};

/**
 * The panel that takes input: the one of the dark copy, which opened
 * last.
 */
const panelOf = (
  canvasElement: HTMLElement,
  name = "Mitgliedschaft hinzufügen",
) =>
  within(
    within(canvasElement.ownerDocument.body)
      .getAllByRole("dialog", { name })
      .at(-1) as HTMLElement,
  );

const meta = preview.meta({
  title: "Features/Affiliations/Editor",
  component: AffiliationEditorView,
  parameters: {
    layout: "fullscreen",
    overlay: true,
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: empty,
    actions: {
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

export const New = meta.story({
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const panel = panelOf(canvasElement);
    // From field to field with Tab; an open list follows the focus.
    await userEvent.click(panel.getByRole("combobox", { name: /Korporation/ }));
    await userEvent.keyboard("palatia");
    await userEvent.click(
      await body.findByRole("option", { name: "KStV Rheno-Palatia Köln" }),
    );
    await expect(args.actions.onOrganizationChange).toHaveBeenCalledWith("o-3");
    await userEvent.tab();
    await userEvent.keyboard("ws 14");
    await userEvent.click(
      await body.findByRole("option", { name: "WS 2014/15" }),
    );
    await expect(args.actions.onStepChange).toHaveBeenCalledWith(
      "step-1",
      "semester",
      "2014W",
    );
    await userEvent.tab();
    await userEvent.keyboard("R");
    await expect(args.actions.onStepChange).toHaveBeenCalledWith(
      "step-1",
      "title",
      "R",
    );
    await userEvent.click(panel.getByRole("button", { name: "Hinzufügen" }));
    await expect(args.actions.onSubmit).toHaveBeenCalledTimes(1);
  },
});

export const Filled = meta.story({
  args: { state: filled },
  play: async ({ args, canvasElement }) => {
    const panel = panelOf(canvasElement);
    await userEvent.click(
      panel.getByRole("button", { name: "Burschung entfernen" }),
    );
    await expect(args.actions.onStepRemove).toHaveBeenCalledWith("step-2");
    await userEvent.click(
      panel.getByRole("button", { name: "Bemerkung hinzufügen: Rezeption" }),
    );
    await expect(args.actions.onNoteShow).toHaveBeenCalledWith("step-1");
    await userEvent.type(
      panel.getByRole("textbox", { name: "Bemerkung" }),
      "!",
    );
    await expect(args.actions.onStepChange).toHaveBeenCalledWith(
      "step-3",
      "note",
      "Im Jubiläumssemester!",
    );
    const add = panel.getByRole("button", { name: "Station hinzufügen" });
    await userEvent.click(add);
    await expect(args.actions.onStepAdd).toHaveBeenCalledTimes(1);
    add.blur();
    await userEvent.unhover(add);
  },
});

export const Editing = meta.story({
  args: { state: editing },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const panel = panelOf(canvasElement, "Mitgliedschaft bearbeiten");
    await expect(
      panel.getByRole("combobox", { name: /Korporation/ }),
    ).toHaveValue("KStV Rheno-Palatia Köln");
    const end = panel.getByRole("combobox", { name: /Beendet im/ });
    await expect(end).toHaveValue("SoSe 2024");
    await userEvent.click(end);
    await userEvent.keyboard("{Control>}a{/Control}sose 20");
    await userEvent.click(
      await body.findByRole("option", { name: "SoSe 2020" }),
    );
    await expect(args.actions.onEndChange).toHaveBeenCalledWith("2020S");
    // Leaving the field closes its list, which hides the rest of the panel.
    await userEvent.tab();
    const ended = panel.getByRole("checkbox", {
      name: "Mitgliedschaft ist beendet",
    });
    await expect(ended).toBeChecked();
    await userEvent.click(ended);
    await expect(args.actions.onEndedChange).toHaveBeenCalledWith(false);
    await userEvent.click(panel.getByRole("button", { name: "Löschen" }));
    await expect(args.actions.onRemove).toHaveBeenCalledTimes(1);
    await userEvent.click(panel.getByRole("button", { name: "Speichern" }));
    await expect(args.actions.onSubmit).toHaveBeenCalledTimes(1);
  },
});

export const EndMissing = meta.story({
  args: {
    state: {
      ...editing,
      end: { kind: "ended", semesterId: "", problem: "missing" },
    },
  },
  play: async ({ canvasElement }) => {
    await expect(
      panelOf(canvasElement, "Mitgliedschaft bearbeiten").getByRole(
        "combobox",
        { name: /Beendet im/ },
      ),
    ).toHaveAccessibleDescription("Bitte wähle ein Semester.");
  },
});

export const StepAfterEnd = meta.story({
  args: {
    state: {
      ...editing,
      end: { kind: "ended", semesterId: "2016S", problem: "before-step" },
    },
  },
  play: async ({ canvasElement }) => {
    await expect(
      panelOf(canvasElement, "Mitgliedschaft bearbeiten").getByRole(
        "combobox",
        { name: /Beendet im/ },
      ),
    ).toHaveAccessibleDescription(
      "Mindestens eine Station liegt nach diesem Semester. Bitte prüfe beides.",
    );
  },
});

export const UnknownAffiliation = meta.story({
  args: { state: { ...editing, notice: "unknown-affiliation" } },
  play: async ({ canvasElement }) => {
    await expect(
      panelOf(canvasElement, "Mitgliedschaft bearbeiten").getByText(
        "Diese Mitgliedschaft gibt es nicht mehr.",
      ),
    ).toBeVisible();
  },
});

export const HalfFilled = meta.story({
  args: {
    state: {
      ...empty,
      organizationProblem: "missing",
      steps: [
        step(1, { semesterId: "2014W", titleProblem: "missing" }),
        step(2, { title: "Burschung", semesterProblem: "missing" }),
        step(3),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const panel = panelOf(canvasElement);
    await expect(
      panel.getByText("Bitte wähle eine Korporation."),
    ).toBeVisible();
    await expect(
      panel.getAllByRole("combobox", { name: /Station/ })[0],
    ).toHaveAccessibleDescription("Bitte gib die Station an.");
    await expect(
      panel.getAllByRole("combobox", { name: /Semester/ })[1],
    ).toHaveAccessibleDescription("Bitte wähle ein Semester.");
    await expect(
      panel.getByRole("button", { name: "Station 1 entfernen" }),
    ).toBeVisible();
  },
});

export const TooLong = meta.story({
  args: {
    state: {
      ...filled,
      steps: [
        step(1, {
          semesterId: "2014W",
          title: "Rezeption ".repeat(11),
          titleProblem: "too-long",
          note: {
            kind: "shown",
            text: "Im Jubiläumssemester ".repeat(25),
            problem: "too-long",
          },
        }),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const panel = panelOf(canvasElement);
    await expect(panel.getByText("Bitte höchstens 100 Zeichen.")).toBeVisible();
    await expect(panel.getByText("Bitte höchstens 500 Zeichen.")).toBeVisible();
  },
});

export const WithoutSteps = meta.story({
  args: { state: { ...filled, steps: [] } },
});

export const Pending = meta.story({
  args: { state: { ...filled, submitState: "pending" } },
});

export const ChoicesLoading = meta.story({
  args: {
    state: {
      ...empty,
      choices: { kind: "loading" },
      submitState: "disabled",
    },
  },
});

export const ChoicesFailed = meta.story({
  args: {
    state: { ...empty, choices: { kind: "failed" }, submitState: "disabled" },
  },
  play: async ({ canvasElement }) => {
    await expect(
      panelOf(canvasElement).getByText(
        "Die Korporationen konnten nicht geladen werden.",
      ),
    ).toBeVisible();
  },
});

export const UnknownOrganization = meta.story({
  args: {
    state: { ...filled, organizationId: "", organizationProblem: "unknown" },
  },
  play: async ({ canvasElement }) => {
    await expect(
      panelOf(canvasElement).getByText(
        "Diese Korporation gibt es nicht mehr. Bitte wähle eine andere.",
      ),
    ).toBeVisible();
  },
});

export const AlreadyAffiliated = meta.story({
  args: {
    state: {
      ...filled,
      organizationId: "",
      organizationProblem: "already-affiliated",
    },
  },
  play: async ({ canvasElement }) => {
    await expect(
      panelOf(canvasElement).getByText(
        "Diese Mitgliedschaft ist schon eingetragen.",
      ),
    ).toBeVisible();
  },
});

export const UnknownMember = meta.story({
  args: { state: { ...filled, notice: "unknown-member" } },
  play: async ({ canvasElement }) => {
    await expect(
      panelOf(canvasElement).getByText("Dieses Mitglied gibt es nicht mehr."),
    ).toBeVisible();
  },
});

export const SaveFailed = meta.story({
  args: { state: { ...filled, notice: "failed" } },
  play: async ({ canvasElement }) => {
    await expect(
      panelOf(canvasElement).getByText(
        "Das hat gerade nicht geklappt. Bitte versuche es erneut.",
      ),
    ).toBeVisible();
  },
});
