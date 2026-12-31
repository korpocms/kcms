import type {
  AffiliationEntry,
  AffiliationToSave,
} from "../../domain/public-api/affiliations-facade";
import type {
  EndState,
  StepField,
  StepRow,
} from "../views/affiliation-editor-view";

/** As many Stationen as the server keeps for one membership. */
const MAX_STEPS = 50;

const MAX_TITLE_LENGTH = 100;

const MAX_NOTE_LENGTH = 500;

/**
 * A Station as it is typed. New ones have no ID, so key tells them apart.
 * isNoteShown says that its note was asked for, isChecked that it was
 * refused half-filled, so it shows what is missing.
 */
export type StepDraft = Readonly<Record<StepField, string>> & {
  readonly key: string;
  readonly isNoteShown: boolean;
  readonly isChecked: boolean;
};

/**
 * A membership as it is typed. endedIn is empty while no semester is
 * chosen, and counts only if isEnded. isChecked says that it was refused,
 * so it shows what is wrong with the organization and the end.
 */
export type AffiliationDraft = {
  readonly organizationId: string;
  readonly isEnded: boolean;
  readonly endedIn: string;
  readonly steps: readonly StepDraft[];
  readonly nextKey: number;
  readonly isChecked: boolean;
};

/** A new membership, with an empty Station to fill in. */
export const NEW_AFFILIATION: AffiliationDraft = withNewStep({
  organizationId: "",
  isEnded: false,
  endedIn: "",
  steps: [],
  nextKey: 1,
  isChecked: false,
});

/** The membership as it is saved, to change it. */
export function draftOf(affiliation: AffiliationEntry): AffiliationDraft {
  return {
    organizationId: affiliation.organization.id,
    isEnded: affiliation.endedIn !== null,
    endedIn: affiliation.endedIn ?? "",
    steps: affiliation.steps.map(({ semester, title, note }, index) => ({
      key: `step-${index + 1}`,
      semester,
      title,
      note: note ?? "",
      isNoteShown: note !== null,
      isChecked: false,
    })),
    nextKey: affiliation.steps.length + 1,
    isChecked: false,
  };
}

/** Whether the membership can have another Station. */
export function hasRoomForStep(draft: AffiliationDraft): boolean {
  return draft.steps.length < MAX_STEPS;
}

export function withNewStep(draft: AffiliationDraft): AffiliationDraft {
  return {
    ...draft,
    steps: [
      ...draft.steps,
      {
        key: `step-${draft.nextKey}`,
        semester: "",
        title: "",
        note: "",
        isNoteShown: false,
        isChecked: false,
      },
    ],
    nextKey: draft.nextKey + 1,
  };
}

/** The draft with the Station of the key changed. */
export function withStep(
  draft: AffiliationDraft,
  key: string,
  change: Partial<Record<StepField, string>> & { isNoteShown?: boolean },
): AffiliationDraft {
  return {
    ...draft,
    steps: draft.steps.map((step) =>
      step.key === key ? { ...step, ...change } : step,
    ),
  };
}

export function withoutStep(
  draft: AffiliationDraft,
  key: string,
): AffiliationDraft {
  return { ...draft, steps: draft.steps.filter((step) => step.key !== key) };
}

/**
 * What to save, without the Stationen that were left empty, or the draft
 * showing what is missing, too long, or after the end.
 */
export function checkDraft(
  draft: AffiliationDraft,
):
  | { readonly kind: "valid"; readonly input: AffiliationToSave }
  | { readonly kind: "invalid"; readonly draft: AffiliationDraft } {
  const steps = draft.steps.filter((step) => !isBlank(step));
  if (
    draft.organizationId === "" ||
    steps.some(hasProblem) ||
    endProblem(draft) !== "none"
  ) {
    return {
      kind: "invalid",
      draft: {
        ...draft,
        steps: draft.steps.map((step) => ({
          ...step,
          isChecked: !isBlank(step),
        })),
        isChecked: true,
      },
    };
  }
  return {
    kind: "valid",
    input: {
      organizationId: draft.organizationId,
      endedIn: draft.isEnded ? draft.endedIn : null,
      steps: steps.map(({ semester, title, note }) => ({
        semester,
        title: title.trim(),
        note: note.trim() === "" ? null : note.trim(),
      })),
    },
  };
}

/** The Station as the panel shows it, at its position from 1. */
export function stepRow(step: StepDraft, position: number): StepRow {
  const title = step.title.trim();
  const isChecked = step.isChecked && !isBlank(step);
  return {
    key: step.key,
    name:
      title === "" ? { kind: "untitled", position } : { kind: "titled", title },
    semesterId: step.semester,
    semesterProblem: isChecked ? semesterProblem(step) : "none",
    title: step.title,
    titleProblem: isChecked ? titleProblem(step) : "none",
    note: step.isNoteShown
      ? {
          kind: "shown",
          text: step.note,
          problem: isChecked ? noteProblem(step) : "none",
        }
      : { kind: "hidden" },
  };
}

/**
 * The end as the panel shows it. isRefused says that the server found a
 * Station after it.
 */
export function endState(
  draft: AffiliationDraft,
  isRefused: boolean,
): EndState {
  if (!draft.isEnded) {
    return { kind: "lasting" };
  }
  const checked = draft.isChecked ? endProblem(draft) : "none";
  return {
    kind: "ended",
    semesterId: draft.endedIn,
    problem: isRefused ? "before-step" : checked,
  };
}

/** The values of semesters sort by time, so they compare as text. */
function endProblem(
  draft: AffiliationDraft,
): "none" | "missing" | "before-step" {
  if (!draft.isEnded) {
    return "none";
  }
  if (draft.endedIn === "") {
    return "missing";
  }
  return draft.steps.some(({ semester }) => semester > draft.endedIn)
    ? "before-step"
    : "none";
}

function isBlank(step: StepDraft): boolean {
  return step.semester === "" && `${step.title}${step.note}`.trim() === "";
}

function hasProblem(step: StepDraft): boolean {
  return [semesterProblem(step), titleProblem(step), noteProblem(step)].some(
    (problem) => problem !== "none",
  );
}

function semesterProblem(step: StepDraft): StepRow["semesterProblem"] {
  return step.semester === "" ? "missing" : "none";
}

function titleProblem(step: StepDraft): StepRow["titleProblem"] {
  if (step.title.trim() === "") {
    return "missing";
  }
  return lengthOf(step.title) > MAX_TITLE_LENGTH ? "too-long" : "none";
}

function noteProblem(step: StepDraft): "none" | "too-long" {
  return lengthOf(step.note) > MAX_NOTE_LENGTH ? "too-long" : "none";
}

/** The characters of the trimmed text, counted as the server does. */
function lengthOf(text: string): number {
  return [...text.trim()].length;
}
