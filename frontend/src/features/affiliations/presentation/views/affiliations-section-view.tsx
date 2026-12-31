import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import type { BandSegment } from "../../../../design-system/atoms/colour-band/atom-colour-band.tsx";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import { AtomToast } from "../../../../design-system/atoms/toast/atom-toast.tsx";
import type { ToastState } from "../../../../design-system/atoms/toast/state/toast-state.ts";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolSearchSelect } from "../../../../design-system/molecules/search-select/mol-search-select.tsx";
import { OrgEditDialog } from "../../../../design-system/organisms/edit-dialog/org-edit-dialog.tsx";
import {
  type HistoryEntry,
  OrgHistorySection,
} from "../../../../design-system/organisms/history-section/org-history-section.tsx";
import { TemplateEmbedded } from "../../../../design-system/templates/embedded/template-embedded.tsx";
import { affiliationsMessages } from "../messages/affiliations-messages";

/**
 * How an organization is shown: its band with the colours as text, or
 * that it has no colours, and the address of its page, missing for a
 * user who may not see it.
 */
export type AffiliationMark =
  | {
      readonly kind: "band";
      readonly href?: string;
      readonly parts: readonly BandSegment[];
      readonly text: string;
    }
  | { readonly kind: "colourless"; readonly href?: string };

/**
 * A membership as the section shows it: the organization's name and
 * mark, and the time it covers, empty while none is recorded.
 */
export type AffiliationItem = {
  readonly id: string;
  readonly name: string;
  readonly period: string;
  readonly mark: AffiliationMark;
};

/** An organization to choose. */
export type OrganizationChoice = {
  readonly id: string;
  readonly name: string;
};

/** What went wrong with the last save, shown in the panel. */
export type AffiliationProblem =
  | "none"
  | "missing-organization"
  | "unknown-organization"
  | "already-affiliated"
  | "unknown-member"
  | "failed";

/**
 * What the section "Weitere Mitgliedschaften" shows: the section, hidden
 * when the caller may not see it, the panel that adds a membership, and
 * the toast of the last save, which stays after the panel closed.
 */
export type AffiliationsSectionState = {
  readonly section:
    | { readonly kind: "loading" }
    | { readonly kind: "failed" }
    | { readonly kind: "hidden" }
    | {
        readonly kind: "loaded";
        readonly affiliations: readonly AffiliationItem[];
        readonly isEditable: boolean;
      };
  readonly dialog:
    | { readonly kind: "closed" }
    | {
        readonly kind: "open";
        /** The chosen organization, or empty for none. */
        readonly organizationId: string;
        readonly choices:
          | { readonly kind: "loading" }
          | { readonly kind: "failed" }
          | {
              readonly kind: "loaded";
              readonly organizations: readonly OrganizationChoice[];
            };
        readonly problem: AffiliationProblem;
        readonly submitState: ButtonState;
      };
  readonly toast:
    | { readonly kind: "none" }
    | { readonly kind: "saved"; readonly key: number };
};

type Messages = (typeof affiliationsMessages)["de-DE"];

type Props = {
  state: AffiliationsSectionState;
  onAdd: () => void;
  onOrganizationChange: (organizationId: string) => void;
  onSubmit: () => void;
  onClose: () => void;
};

type Open = Extract<AffiliationsSectionState["dialog"], { kind: "open" }>;

/**
 * The member's memberships in other associations on the profile page
 * (PRD 017), and the panel that adds one.
 */
export function AffiliationsSectionView(props: Props): ReactElement {
  const messages = useMessages(affiliationsMessages);
  return (
    <TemplateEmbedded
      content={section(props, messages)}
      overlay={dialog(props, messages)}
      toast={<AtomToast state={toastState(props.state.toast, messages)} />}
    />
  );
}

function section(props: Props, messages: Messages): ReactNode {
  const state = props.state.section;
  switch (state.kind) {
    case "loading":
      return <AtomSkeleton shape="block" label={messages.section.loading} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.section.loadFailed} />;
    case "hidden":
      return null;
    case "loaded":
      return (
        <OrgHistorySection
          title={messages.section.title}
          entries={state.affiliations.map(entry)}
          emptyText={messages.section.empty}
          action={action(state.isEditable, props, messages)}
        />
      );
  }
}

function entry(affiliation: AffiliationItem): HistoryEntry {
  return {
    id: affiliation.id,
    record: {
      name: affiliation.name,
      href: affiliation.mark.href,
      mark: recordMark(affiliation.mark),
    },
    period: affiliation.period,
    steps: [],
  };
}

// Without colours the handshake of the register stands in for the band.
function recordMark(mark: AffiliationMark): HistoryEntry["record"]["mark"] {
  switch (mark.kind) {
    case "colourless":
      return { kind: "glyph", glyph: glyphs.handshake };
    case "band":
      return { kind: "band", segments: mark.parts, label: mark.text };
  }
}

function action(
  isEditable: boolean,
  props: Props,
  messages: Messages,
): { label: string; onPress: () => void } | undefined {
  switch (isEditable) {
    case false:
      return undefined;
    case true:
      return { label: messages.section.add, onPress: props.onAdd };
  }
}

function dialog(props: Props, messages: Messages): ReactNode {
  const state = props.state.dialog;
  switch (state.kind) {
    case "closed":
      return null;
    case "open":
      return (
        <OrgEditDialog
          isOpen={true}
          title={messages.dialog.title}
          description={messages.dialog.hint}
          presentation="side-panel"
          notice={notice(state.problem, messages)}
          fields={organizationField(state, props, messages)}
          submitLabel={messages.dialog.submit}
          cancelLabel={messages.dialog.cancel}
          submitState={state.submitState}
          onSubmit={props.onSubmit}
          onClose={props.onClose}
        />
      );
  }
}

/** The organization, chosen by name. */
function organizationField(
  state: Open,
  props: Props,
  messages: Messages,
): ReactNode {
  const choices = state.choices;
  switch (choices.kind) {
    case "loading":
      return (
        <AtomSkeleton shape="line" label={messages.dialog.choicesLoading} />
      );
    case "failed":
      return <MolNotice tone="danger" text={messages.dialog.choicesFailed} />;
    case "loaded":
      return (
        <MolSearchSelect
          label={messages.dialog.organization}
          value={nameOf(state.organizationId, choices.organizations)}
          options={choices.organizations.map(({ name }) => name)}
          isRequired={true}
          hint={messages.dialog.organizationHint}
          error={organizationError(state.problem, messages)}
          onChange={(name) =>
            props.onOrganizationChange(idOf(name, choices.organizations))
          }
        />
      );
  }
}

/** The name of the organization with the ID, or empty for none. */
function nameOf(
  organizationId: string,
  organizations: readonly OrganizationChoice[],
): string {
  return organizations
    .filter(({ id }) => id === organizationId)
    .map(({ name }) => name)
    .join("");
}

/** The ID of the organization with the name, or empty for none. */
function idOf(
  name: string,
  organizations: readonly OrganizationChoice[],
): string {
  return organizations
    .filter((organization) => organization.name === name)
    .slice(0, 1)
    .map(({ id }) => id)
    .join("");
}

function organizationError(
  problem: AffiliationProblem,
  messages: Messages,
): string | undefined {
  switch (problem) {
    case "none":
    case "unknown-member":
    case "failed":
      return undefined;
    case "missing-organization":
      return messages.dialog.missingOrganization;
    case "unknown-organization":
      return messages.dialog.unknownOrganization;
    case "already-affiliated":
      return messages.dialog.alreadyAffiliated;
  }
}

function notice(problem: AffiliationProblem, messages: Messages): ReactNode {
  switch (problem) {
    case "none":
    case "missing-organization":
    case "unknown-organization":
    case "already-affiliated":
      return null;
    case "unknown-member":
      return <MolNotice tone="danger" text={messages.dialog.unknownMember} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.dialog.failed} />;
  }
}

function toastState(
  toast: AffiliationsSectionState["toast"],
  messages: Messages,
): ToastState {
  switch (toast.kind) {
    case "none":
      return { status: "none" };
    case "saved":
      return {
        status: "shown",
        key: String(toast.key),
        message: messages.saved,
      };
  }
}
