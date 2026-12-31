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
  AffiliationRemoveResult,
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
  draftOf,
  endState,
  hasRoomForStep,
  NEW_AFFILIATION,
  stepRow,
  withNewStep,
  withoutStep,
  withStep,
} from "./affiliation-draft";
import { affiliationPeriod } from "./affiliation-period";
import {
  AFFILIATIONS_QUERY_KEY,
  choicesRead,
  profileRead,
} from "./affiliations-queries";

/** Why the last change was not done. */
type Refusal =
  | "none"
  | "unknown-organization"
  | "already-affiliated"
  | "unknown-affiliation"
  | "step-after-end"
  | "unknown-member"
  | "failed";

/**
 * The panel with the affiliation it changes, null for a new one, or the
 * question before that affiliation is deleted, which keeps the draft in
 * case the answer is no.
 */
type Dialog =
  | { readonly kind: "closed" }
  | {
      readonly kind: "open";
      readonly affiliation: AffiliationEntry | null;
      readonly draft: AffiliationDraft;
      readonly refusal: Refusal;
    }
  | {
      readonly kind: "removing";
      readonly affiliation: AffiliationEntry;
      readonly draft: AffiliationDraft;
    };

type SaveInput = {
  readonly input: AffiliationToSave;
  readonly affiliation: AffiliationEntry | null;
  readonly draft: AffiliationDraft;
};

type RemoveInput = {
  readonly affiliation: AffiliationEntry;
  readonly draft: AffiliationDraft;
};

const CLOSED: Dialog = { kind: "closed" };

/**
 * The state and actions of the section "Weitere Mitgliedschaften" on a
 * member's profile. It offers to add, change, and delete memberships if
 * the API allows the caller to, and loads the organizations to choose
 * from once the panel opens.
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
  const choices = useRead(
    dialog.kind === "closed" ? null : choicesRead(facade),
  );
  const data = latestData(profile);
  const affiliations =
    data?.kind === "visible" ? data.profile.affiliations : [];
  const marks = useMarks(affiliations.map(({ organization }) => organization));

  const finish = ({
    kind,
    profile: next,
  }: Extract<
    AffiliationSaveResult | AffiliationRemoveResult,
    { kind: "saved" | "removed" }
  >) => {
    cache.set(profileRead(facade, memberId), {
      kind: "visible",
      profile: next,
    });
    setToast((last) => ({
      kind,
      key: last.kind === "none" ? 1 : last.key + 1,
    }));
    setDialog(CLOSED);
  };

  const save = useChange({
    run: ({ input, affiliation }: SaveInput) =>
      facade.save(memberId, affiliation?.id ?? null, input),
    onOutcome: (outcome, { affiliation, draft }) => {
      if (outcome.kind !== "saved") {
        setDialog({ kind: "open", affiliation, ...refused(outcome, draft) });
        // What is shown and offered was out of date if it was refused.
        return cache.invalidate(AFFILIATIONS_QUERY_KEY);
      }
      finish(outcome);
    },
  });

  const remove = useChange({
    run: ({ affiliation }: RemoveInput) =>
      facade.remove(memberId, affiliation.id),
    onOutcome: (outcome, { affiliation, draft }) => {
      if (outcome.kind !== "removed") {
        // The question cannot say why it failed; the panel can.
        setDialog({ kind: "open", affiliation, ...refused(outcome, draft) });
        return cache.invalidate(AFFILIATIONS_QUERY_KEY);
      }
      finish(outcome);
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

  const choicesState = (
    current: AffiliationEntry | null,
  ): AffiliationEditorState["choices"] => {
    switch (choices.kind) {
      case "idle":
      case "loading":
        return { kind: "loading" };
      case "failed":
        return { kind: "failed" };
      case "loaded":
        return {
          kind: "loaded",
          organizations: offeredOrganizations(
            choices.data,
            affiliations,
            current,
          ),
        };
    }
  };

  const submitState = (): AffiliationEditorState["submitState"] => {
    if (save.isRunning) {
      return "pending";
    }
    return choices.kind === "loaded" ? "enabled" : "disabled";
  };

  const editor = ({
    affiliation,
    draft,
    refusal,
  }: Extract<Dialog, { kind: "open" }>): AffiliationEditorState => ({
    mode: affiliation === null ? "new" : "edit",
    organizationId: draft.organizationId,
    organizationProblem: organizationProblem(draft, refusal),
    choices: choicesState(affiliation),
    semesters: facade
      .semesterChoices(today)
      .map((id) => ({ id, name: facade.semesterLabel(id) })),
    steps: draft.steps.map((step, index) => stepRow(step, index + 1)),
    addStepState: hasRoomForStep(draft) ? "enabled" : "disabled",
    end: endState(draft, refusal === "step-after-end"),
    notice: noticeOf(refusal),
    submitState: submitState(),
  });

  const dialogState = (): AffiliationsSectionState["dialog"] => {
    switch (dialog.kind) {
      case "closed":
        return { kind: "closed" };
      case "open":
        return { kind: "open", editor: editor(dialog) };
      case "removing":
        return {
          kind: "removing",
          organization: dialog.affiliation.organization.name,
          confirmState: remove.isRunning ? "pending" : "enabled",
        };
    }
  };

  const state: AffiliationsSectionState = {
    section,
    dialog: dialogState(),
    toast,
  };

  const edit = (change: (draft: AffiliationDraft) => AffiliationDraft) =>
    setDialog((current) =>
      current.kind === "open"
        ? { ...current, draft: change(current.draft), refusal: "none" }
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
    onEndedChange: (isEnded) => edit((draft) => ({ ...draft, isEnded })),
    onEndChange: (endedIn) => edit((draft) => ({ ...draft, endedIn })),
    onSubmit: () => {
      if (dialog.kind !== "open" || submitState() !== "enabled") {
        return;
      }
      const checked = checkDraft(dialog.draft);
      if (checked.kind === "invalid") {
        setDialog({ ...dialog, draft: checked.draft, refusal: "none" });
        return;
      }
      const { affiliation, draft } = dialog;
      save.start({ input: checked.input, affiliation, draft });
    },
    onRemove: () => {
      if (dialog.kind === "open" && dialog.affiliation !== null) {
        const { affiliation, draft } = dialog;
        setDialog({ kind: "removing", affiliation, draft });
      }
    },
    onClose: () => setDialog(CLOSED),
  };

  return {
    state,
    onAdd: () =>
      setDialog({
        kind: "open",
        affiliation: null,
        draft: NEW_AFFILIATION,
        refusal: "none",
      }),
    onEdit: (id: string) => {
      const affiliation = affiliations.find((entry) => entry.id === id);
      if (affiliation !== undefined) {
        const draft = draftOf(affiliation);
        setDialog({ kind: "open", affiliation, draft, refusal: "none" });
      }
    },
    editorActions,
    onRemoveConfirm: () => {
      if (dialog.kind === "removing" && !remove.isRunning) {
        const { affiliation, draft } = dialog;
        remove.start({ affiliation, draft });
      }
    },
    /** Back to the panel, with what was typed there. */
    onRemoveCancel: () => {
      if (dialog.kind === "removing" && !remove.isRunning) {
        setDialog({ ...dialog, kind: "open", refusal: "none" });
      }
    },
  };
}

/**
 * The organizations the member does not belong to yet, and the one of the
 * membership that is changed.
 */
export function offeredOrganizations(
  organizations: readonly AffiliationOrganizationEntry[],
  affiliations: readonly AffiliationEntry[],
  current: AffiliationEntry | null,
): readonly Choice[] {
  const taken = new Set(
    affiliations
      .filter(({ id }) => id !== current?.id)
      .map(({ organization }) => organization.id),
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
  return {
    id: affiliation.id,
    name,
    period: affiliationPeriod(affiliation.steps, affiliation.endedIn, labelOf),
    status: affiliation.endedIn === null ? "current" : "former",
    mark: marks.get(id) ?? { kind: "colourless" },
    steps: affiliation.steps.map(({ semester, title, note }) => ({
      semester: labelOf(semester),
      title,
      note: note ?? undefined,
    })),
  };
}

/** What the panel says about a refusal that no field shows. */
function noticeOf(refusal: Refusal): AffiliationEditorState["notice"] {
  switch (refusal) {
    case "unknown-affiliation":
    case "unknown-member":
    case "failed":
      return refusal;
    case "none":
    case "unknown-organization":
    case "already-affiliated":
    case "step-after-end":
      return "none";
  }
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
    case "unknown-affiliation":
    case "step-after-end":
    case "unknown-member":
    case "failed":
      return draft.isChecked && draft.organizationId === ""
        ? "missing"
        : "none";
  }
}

/**
 * The panel after a change that was not done. An organization that can no
 * longer be chosen is taken back; the Stationen stay.
 */
function refused(
  outcome: Exclude<
    ReportedOutcome<AffiliationSaveResult | AffiliationRemoveResult>,
    { kind: "saved" | "removed" }
  >,
  draft: AffiliationDraft,
): { draft: AffiliationDraft; refusal: Refusal } {
  switch (outcome.kind) {
    case "unknown-organization":
    case "already-affiliated":
      return { draft: { ...draft, organizationId: "" }, refusal: outcome.kind };
    case "step-after-end":
    case "unknown-affiliation":
    case "unknown-member":
      return { draft, refusal: outcome.kind };
    case "serverError":
    case "timeout":
    case "unreachable":
    case "invalidResponse":
      return { draft, refusal: "failed" };
  }
}
