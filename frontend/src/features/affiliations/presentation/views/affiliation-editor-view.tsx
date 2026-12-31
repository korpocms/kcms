import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolSearchSelect } from "../../../../design-system/molecules/search-select/mol-search-select.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { OrgEditDialog } from "../../../../design-system/organisms/edit-dialog/org-edit-dialog.tsx";
import {
  OrgRemovableRows,
  type RemovableRowItem,
} from "../../../../design-system/organisms/removable-rows/org-removable-rows.tsx";
import { affiliationsMessages } from "../messages/affiliations-messages";

/** Something to choose by its name, which no other choice shares. */
export type Choice = {
  readonly id: string;
  readonly name: string;
};

/** The fields of a Station. */
export type StepField = "semester" | "title" | "note";

/** The note of a Station: not asked for yet, or as typed. */
export type StepNote =
  | { readonly kind: "hidden" }
  | {
      readonly kind: "shown";
      readonly text: string;
      readonly problem: "none" | "too-long";
    };

/**
 * A Station as it is typed. key stays with the row while others come and
 * go; semesterId is empty while none is chosen. name is what the buttons
 * of the row call it: its title, or its position until it has one.
 */
export type StepRow = {
  readonly key: string;
  readonly name:
    | { readonly kind: "titled"; readonly title: string }
    | { readonly kind: "untitled"; readonly position: number };
  readonly semesterId: string;
  readonly semesterProblem: "none" | "missing";
  readonly title: string;
  readonly titleProblem: "none" | "missing" | "too-long";
  readonly note: StepNote;
};

/** Why the organization cannot be saved. */
export type OrganizationProblem =
  | "none"
  | "missing"
  | "unknown"
  | "already-affiliated";

/** The panel with a membership as it is typed. */
export type AffiliationEditorState = {
  /** The chosen organization, or empty for none. */
  readonly organizationId: string;
  readonly organizationProblem: OrganizationProblem;
  readonly choices:
    | { readonly kind: "loading" }
    | { readonly kind: "failed" }
    | { readonly kind: "loaded"; readonly organizations: readonly Choice[] };
  /** The semesters a Station can have, newest first. */
  readonly semesters: readonly Choice[];
  readonly steps: readonly StepRow[];
  /** Disabled once the membership has as many Stationen as it can. */
  readonly addStepState: ButtonState;
  /** Why the last save was not done, unless a field shows it. */
  readonly notice: "none" | "unknown-member" | "failed";
  readonly submitState: ButtonState;
};

/** What the user does in the panel. */
export type AffiliationEditorActions = {
  readonly onOrganizationChange: (organizationId: string) => void;
  readonly onStepChange: (key: string, field: StepField, value: string) => void;
  readonly onNoteShow: (key: string) => void;
  readonly onStepAdd: () => void;
  readonly onStepRemove: (key: string) => void;
  readonly onSubmit: () => void;
  readonly onClose: () => void;
};

type Messages = (typeof affiliationsMessages)["de-DE"]["dialog"];

type Props = {
  state: AffiliationEditorState;
  actions: AffiliationEditorActions;
};

/**
 * The side panel that adds a membership in another association with its
 * Stationen (PRD 017).
 */
export function AffiliationEditorView(props: Props): ReactElement {
  const messages = useMessages(affiliationsMessages).dialog;
  const { state, actions } = props;
  return (
    <OrgEditDialog
      isOpen={true}
      title={messages.title}
      description={messages.hint}
      presentation="side-panel"
      notice={notice(state.notice, messages)}
      fields={
        <>
          {organizationField(props, messages)}
          <OrgRemovableRows
            title={messages.steps}
            rows={state.steps.map((step) => stepRow(step, props, messages))}
            add={{
              label: messages.addStep,
              state: state.addStepState,
              onPress: actions.onStepAdd,
            }}
          />
        </>
      }
      submitLabel={messages.submit}
      cancelLabel={messages.cancel}
      submitState={state.submitState}
      onSubmit={actions.onSubmit}
      onClose={actions.onClose}
    />
  );
}

/** The organization, chosen by name. */
function organizationField(props: Props, messages: Messages): ReactNode {
  const { state, actions } = props;
  switch (state.choices.kind) {
    case "loading":
      return <AtomSkeleton shape="line" label={messages.choicesLoading} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.choicesFailed} />;
    case "loaded": {
      const { organizations } = state.choices;
      return (
        <MolSearchSelect
          label={messages.organization}
          value={nameOf(state.organizationId, organizations)}
          options={organizations.map(({ name }) => name)}
          isRequired={true}
          hint={messages.organizationHint}
          error={organizationError(state.organizationProblem, messages)}
          onChange={(name) =>
            actions.onOrganizationChange(idOf(name, organizations))
          }
        />
      );
    }
  }
}

/** A Station: its semester, what happened, and its note. */
function stepRow(
  step: StepRow,
  { state, actions }: Props,
  messages: Messages,
): RemovableRowItem {
  const name = stepName(step.name, messages);
  const { semesters } = state;
  return {
    id: step.key,
    short: (
      <MolSearchSelect
        label={messages.semester}
        value={nameOf(step.semesterId, semesters)}
        options={semesters.map((semester) => semester.name)}
        isRequired={true}
        error={semesterError(step.semesterProblem, messages)}
        onChange={(semester) =>
          actions.onStepChange(step.key, "semester", idOf(semester, semesters))
        }
      />
    ),
    long: (
      <MolTextField
        label={messages.step}
        value={step.title}
        isRequired={true}
        autoComplete="off"
        suggestions={messages.stepSuggestions}
        error={titleError(step.titleProblem, messages)}
        onChange={(title) => actions.onStepChange(step.key, "title", title)}
      />
    ),
    remove: {
      label: messages.removeStep(name),
      onPress: () => actions.onStepRemove(step.key),
    },
    further: note(step, name, actions, messages),
  };
}

function note(
  step: StepRow,
  name: string,
  actions: AffiliationEditorActions,
  messages: Messages,
): RemovableRowItem["further"] {
  switch (step.note.kind) {
    case "hidden":
      return {
        kind: "button",
        label: messages.addNote,
        accessibleLabel: messages.addNoteTo(name),
        onPress: () => actions.onNoteShow(step.key),
      };
    case "shown":
      return {
        kind: "field",
        field: (
          <MolTextField
            label={messages.note}
            value={step.note.text}
            autoComplete="off"
            error={noteError(step.note.problem, messages)}
            onChange={(text) => actions.onStepChange(step.key, "note", text)}
          />
        ),
      };
  }
}

function stepName(name: StepRow["name"], messages: Messages): string {
  switch (name.kind) {
    case "titled":
      return name.title;
    case "untitled":
      return messages.stepAt(name.position);
  }
}

/** The name of the choice with the ID, or empty for none. */
function nameOf(id: string, choices: readonly Choice[]): string {
  return choices
    .filter((choice) => choice.id === id)
    .map(({ name }) => name)
    .join("");
}

/** The ID of the choice with the name, or empty for none. */
function idOf(name: string, choices: readonly Choice[]): string {
  return choices
    .filter((choice) => choice.name === name)
    .slice(0, 1)
    .map(({ id }) => id)
    .join("");
}

function organizationError(
  problem: OrganizationProblem,
  messages: Messages,
): string | undefined {
  switch (problem) {
    case "none":
      return undefined;
    case "missing":
      return messages.missingOrganization;
    case "unknown":
      return messages.unknownOrganization;
    case "already-affiliated":
      return messages.alreadyAffiliated;
  }
}

function semesterError(
  problem: StepRow["semesterProblem"],
  messages: Messages,
): string | undefined {
  switch (problem) {
    case "none":
      return undefined;
    case "missing":
      return messages.missingSemester;
  }
}

function titleError(
  problem: StepRow["titleProblem"],
  messages: Messages,
): string | undefined {
  switch (problem) {
    case "none":
      return undefined;
    case "missing":
      return messages.missingTitle;
    case "too-long":
      return messages.titleTooLong;
  }
}

function noteError(
  problem: "none" | "too-long",
  messages: Messages,
): string | undefined {
  switch (problem) {
    case "none":
      return undefined;
    case "too-long":
      return messages.noteTooLong;
  }
}

function notice(
  problem: AffiliationEditorState["notice"],
  messages: Messages,
): ReactNode {
  switch (problem) {
    case "none":
      return null;
    case "unknown-member":
      return <MolNotice tone="danger" text={messages.unknownMember} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.failed} />;
  }
}
