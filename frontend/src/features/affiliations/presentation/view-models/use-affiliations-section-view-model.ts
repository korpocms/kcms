import { useState } from "react";
import { latestData } from "../../../../core/query/public-api/read";
import { useReadCache } from "../../../../core/query/public-api/read-cache";
import {
  type ReportedOutcome,
  useChange,
} from "../../../../core/query/public-api/use-change";
import { useRead } from "../../../../core/query/public-api/use-read";
import { useSearchQuery } from "../../../../core/search-query/public-api/search-query-context";
import type {
  AffiliationEntry,
  AffiliationOrganizationEntry,
  AffiliationSaveResult,
  AffiliationsFacade,
  AffiliationToSave,
} from "../../domain/public-api/affiliations-facade";
import type {
  AffiliationEditorActions,
  AffiliationEditorState,
  Choice,
  OrganizationProblem,
} from "../views/affiliation-editor-view";
import type {
  AffiliationItem,
  AffiliationMark,
  AffiliationsSectionState,
} from "../views/affiliations-section-view";
import {
  type AffiliationDraft,
  checkDraft,
  hasRoomForStep,
  NEW_AFFILIATION,
  stepRow,
  withNewStep,
  withoutStep,
  withStep,
} from "./affiliation-draft";
import {
  AFFILIATIONS_QUERY_KEY,
  choicesRead,
  profileRead,
} from "./affiliations-queries";

/** Why the last save was not done. */
type Refusal =
  | "none"
  | "unknown-organization"
  | "already-affiliated"
  | "unknown-member"
  | "failed";

type Dialog =
  | { readonly kind: "closed" }
  | {
      readonly kind: "open";
      readonly draft: AffiliationDraft;
      readonly refusal: Refusal;
    };

const CLOSED: Dialog = { kind: "closed" };

/**
 * The state and actions of the section "Weitere Mitgliedschaften" on a
 * member's profile. It offers to add a membership if the API allows the
 * caller to, and loads the organizations to choose from once the panel
 * opens.
 */
export function useAffiliationsSectionViewModel(
  facade: AffiliationsFacade,
  memberId: string,
  useMarks: (
    organizations: readonly AffiliationOrganizationEntry[],
  ) => ReadonlyMap<string, AffiliationMark>,
) {
  const cache = useReadCache();
  const { today } = useSearchQuery();
  const [dialog, setDialog] = useState<Dialog>(CLOSED);
  const [toast, setToast] = useState<AffiliationsSectionState["toast"]>({
    kind: "none",
  });
  const profile = useRead(profileRead(facade, memberId));
  const choices = useRead(dialog.kind === "open" ? choicesRead(facade) : null);
  const data = latestData(profile);
  const affiliations =
    data?.kind === "visible" ? data.profile.affiliations : [];
  const marks = useMarks(affiliations.map(({ organization }) => organization));

  const save = useChange({
    run: ({ input }: { input: AffiliationToSave; draft: AffiliationDraft }) =>
      facade.save(memberId, input),
    onOutcome: (outcome, { draft }) => {
      if (outcome.kind !== "saved") {
        setDialog({ kind: "open", ...refused(outcome, draft) });
        // What is shown and offered was out of date if it was refused.
        return cache.invalidate(AFFILIATIONS_QUERY_KEY);
      }
      cache.set(profileRead(facade, memberId), {
        kind: "visible",
        profile: outcome.profile,
      });
      setToast((last) => ({
        kind: "saved",
        key: last.kind === "saved" ? last.key + 1 : 1,
      }));
      setDialog(CLOSED);
    },
  });

  const section = ((): AffiliationsSectionState["section"] => {
    switch (profile.kind) {
      case "idle":
      case "loading":
        return { kind: "loading" };
      case "failed":
        return { kind: "failed" };
      case "loaded":
        return profile.data.kind === "hidden"
          ? { kind: "hidden" }
          : {
              kind: "loaded",
              affiliations: affiliations.map((affiliation) =>
                affiliationItem(affiliation, marks, facade.semesterLabel),
              ),
              isEditable: profile.data.profile.canEdit,
            };
    }
  })();

  const choicesState = ((): AffiliationEditorState["choices"] => {
    switch (choices.kind) {
      case "idle":
      case "loading":
        return { kind: "loading" };
      case "failed":
        return { kind: "failed" };
      case "loaded":
        return {
          kind: "loaded",
          organizations: offeredOrganizations(choices.data, affiliations),
        };
    }
  })();

  const submitState = (): AffiliationEditorState["submitState"] => {
    if (save.isRunning) {
      return "pending";
    }
    return choicesState.kind === "loaded" ? "enabled" : "disabled";
  };

  const editor = (
    draft: AffiliationDraft,
    refusal: Refusal,
  ): AffiliationEditorState => ({
    organizationId: draft.organizationId,
    organizationProblem: organizationProblem(draft, refusal),
    choices: choicesState,
    semesters: facade
      .semesterChoices(today)
      .map((id) => ({ id, name: facade.semesterLabel(id) })),
    steps: draft.steps.map((step, index) => stepRow(step, index + 1)),
    addStepState: hasRoomForStep(draft) ? "enabled" : "disabled",
    notice:
      refusal === "unknown-member" || refusal === "failed" ? refusal : "none",
    submitState: submitState(),
  });

  const state: AffiliationsSectionState = {
    section,
    dialog:
      dialog.kind === "closed"
        ? { kind: "closed" }
        : { kind: "open", editor: editor(dialog.draft, dialog.refusal) },
    toast,
  };

  const edit = (change: (draft: AffiliationDraft) => AffiliationDraft) =>
    setDialog((current) =>
      current.kind === "open"
        ? { kind: "open", draft: change(current.draft), refusal: "none" }
        : current,
    );

  const editorActions: AffiliationEditorActions = {
    onOrganizationChange: (organizationId) =>
      edit((draft) => ({ ...draft, organizationId })),
    onStepChange: (key, field, value) =>
      edit((draft) => withStep(draft, key, { [field]: value })),
    onNoteShow: (key) =>
      edit((draft) => withStep(draft, key, { isNoteShown: true })),
    onStepAdd: () => edit(withNewStep),
    onStepRemove: (key) => edit((draft) => withoutStep(draft, key)),
    onSubmit: () => {
      if (dialog.kind !== "open" || submitState() !== "enabled") {
        return;
      }
      const checked = checkDraft(dialog.draft);
      if (checked.kind === "invalid") {
        setDialog({ kind: "open", draft: checked.draft, refusal: "none" });
        return;
      }
      save.start({ input: checked.input, draft: dialog.draft });
    },
    onClose: () => setDialog(CLOSED),
  };

  return {
    state,
    onAdd: () =>
      setDialog({ kind: "open", draft: NEW_AFFILIATION, refusal: "none" }),
    editorActions,
  };
}

/** The organizations the member does not belong to yet. */
export function offeredOrganizations(
  organizations: readonly AffiliationOrganizationEntry[],
  affiliations: readonly AffiliationEntry[],
): readonly Choice[] {
  const taken = new Set(
    affiliations.map(({ organization }) => organization.id),
  );
  return organizations
    .filter(({ id }) => !taken.has(id))
    .map(({ id, name }) => ({ id, name }));
}

/** An affiliation as the section shows it, its semesters written by labelOf. */
export function affiliationItem(
  affiliation: AffiliationEntry,
  marks: ReadonlyMap<string, AffiliationMark>,
  labelOf: (semester: string) => string,
): AffiliationItem {
  const { id, name } = affiliation.organization;
  const [first] = affiliation.steps;
  return {
    id: affiliation.id,
    name,
    period:
      first === undefined
        ? { kind: "unknown" }
        : { kind: "since", semester: labelOf(first.semester) },
    mark: marks.get(id) ?? { kind: "colourless" },
    steps: affiliation.steps.map(({ semester, title, note }) => ({
      semester: labelOf(semester),
      title,
      note: note ?? undefined,
    })),
  };
}

function organizationProblem(
  draft: AffiliationDraft,
  refusal: Refusal,
): OrganizationProblem {
  switch (refusal) {
    case "unknown-organization":
      return "unknown";
    case "already-affiliated":
      return refusal;
    case "none":
    case "unknown-member":
    case "failed":
      return draft.isChecked && draft.organizationId === ""
        ? "missing"
        : "none";
  }
}

/**
 * The panel after a save that was not done. An organization that can no
 * longer be chosen is taken back; the Stationen stay.
 */
function refused(
  outcome: Exclude<ReportedOutcome<AffiliationSaveResult>, { kind: "saved" }>,
  draft: AffiliationDraft,
): { draft: AffiliationDraft; refusal: Refusal } {
  switch (outcome.kind) {
    case "unknown-organization":
    case "already-affiliated":
      return { draft: { ...draft, organizationId: "" }, refusal: outcome.kind };
    case "unknown-member":
      return { draft, refusal: outcome.kind };
    case "serverError":
    case "timeout":
    case "unreachable":
    case "invalidResponse":
      return { draft, refusal: "failed" };
  }
}
