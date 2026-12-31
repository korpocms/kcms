import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import type { BandSegment } from "../../../../design-system/atoms/colour-band/atom-colour-band.tsx";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import { AtomToast } from "../../../../design-system/atoms/toast/atom-toast.tsx";
import type { ToastState } from "../../../../design-system/atoms/toast/state/toast-state.ts";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { OrgConfirmDialog } from "../../../../design-system/organisms/confirm-dialog/org-confirm-dialog.tsx";
import {
  type HistoryEntry,
  OrgHistorySection,
} from "../../../../design-system/organisms/history-section/org-history-section.tsx";
import { TemplateEmbedded } from "../../../../design-system/templates/embedded/template-embedded.tsx";
import { affiliationsMessages } from "../messages/affiliations-messages";
import {
  type AffiliationEditorActions,
  type AffiliationEditorState,
  AffiliationEditorView,
} from "./affiliation-editor-view";
import { type AffiliationPeriod, periodText } from "./affiliation-period-text";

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

/** What happened in one semester, its name already written. */
export type AffiliationItemStep = {
  readonly semester: string;
  readonly title: string;
  readonly note?: string;
};

/**
 * A membership as the section shows it: the organization's name and
 * mark, the time it covers, whether it is over, and its Stationen by
 * semester.
 */
export type AffiliationItem = {
  readonly id: string;
  readonly name: string;
  readonly period: AffiliationPeriod;
  readonly status: "current" | "former";
  readonly mark: AffiliationMark;
  readonly steps: readonly AffiliationItemStep[];
};

/**
 * What the section "Weitere Mitgliedschaften" shows: the section, hidden
 * when the caller may not see it, the panel that adds or changes a
 * membership or the question before one is deleted, and the toast of the
 * last change, which stays after the panel closed.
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
    | { readonly kind: "open"; readonly editor: AffiliationEditorState }
    | {
        readonly kind: "removing";
        readonly organization: string;
        readonly confirmState: ButtonState;
      };
  readonly toast:
    | { readonly kind: "none" }
    | { readonly kind: "saved" | "removed"; readonly key: number };
};

type Messages = (typeof affiliationsMessages)["de-DE"];

type Props = {
  state: AffiliationsSectionState;
  onAdd: () => void;
  onEdit: (id: string) => void;
  editorActions: AffiliationEditorActions;
  onRemoveConfirm: () => void;
  onRemoveCancel: () => void;
};

/**
 * The member's memberships in other associations on the profile page
 * (PRD 017), and the panel that adds or changes one.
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
          entries={state.affiliations.map((affiliation) =>
            entry(affiliation, state.isEditable, props, messages),
          )}
          emptyText={messages.section.empty}
          action={action(state.isEditable, messages.section.add, props.onAdd)}
        />
      );
  }
}

function entry(
  affiliation: AffiliationItem,
  isEditable: boolean,
  props: Props,
  messages: Messages,
): HistoryEntry {
  return {
    id: affiliation.id,
    record: {
      name: affiliation.name,
      href: affiliation.mark.href,
      mark: recordMark(affiliation.mark),
    },
    period: periodText(affiliation.period, messages),
    badge: badge(affiliation.status, messages),
    steps: affiliation.steps.map(({ semester, title, note }) => ({
      date: semester,
      title,
      note,
    })),
    action: action(isEditable, messages.section.edit, () =>
      props.onEdit(affiliation.id),
    ),
  };
}

function badge(
  status: AffiliationItem["status"],
  messages: Messages,
): string | undefined {
  switch (status) {
    case "current":
      return undefined;
    case "former":
      return messages.section.former;
  }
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
  label: string,
  onPress: () => void,
): { label: string; onPress: () => void } | undefined {
  switch (isEditable) {
    case false:
      return undefined;
    case true:
      return { label, onPress };
  }
}

function dialog(props: Props, messages: Messages): ReactNode {
  const state = props.state.dialog;
  switch (state.kind) {
    case "closed":
      return null;
    case "open":
      return (
        <AffiliationEditorView
          state={state.editor}
          actions={props.editorActions}
        />
      );
    case "removing":
      return (
        <OrgConfirmDialog
          isOpen={true}
          title={messages.removal.title}
          description={messages.removal.description(state.organization)}
          confirmLabel={messages.removal.confirm}
          cancelLabel={messages.removal.cancel}
          confirmState={state.confirmState}
          onConfirm={props.onRemoveConfirm}
          onClose={props.onRemoveCancel}
        />
      );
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
      return shown(toast.key, messages.saved);
    case "removed":
      return shown(toast.key, messages.removed);
  }
}

function shown(key: number, message: string): ToastState {
  return { status: "shown", key: String(key), message };
}
