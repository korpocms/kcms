import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import type { BandSegment } from "../../../../design-system/atoms/colour-band/atom-colour-band.tsx";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import { AtomToast } from "../../../../design-system/atoms/toast/atom-toast.tsx";
import type { ToastState } from "../../../../design-system/atoms/toast/state/toast-state.ts";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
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
 * The time a membership covers: unknown without a Station, or since the
 * semester of the first one, already written.
 */
export type AffiliationPeriod =
  | { readonly kind: "unknown" }
  | { readonly kind: "since"; readonly semester: string };

/** What happened in one semester, its name already written. */
export type AffiliationItemStep = {
  readonly semester: string;
  readonly title: string;
  readonly note?: string;
};

/**
 * A membership as the section shows it: the organization's name and
 * mark, the time it covers, and its Stationen by semester.
 */
export type AffiliationItem = {
  readonly id: string;
  readonly name: string;
  readonly period: AffiliationPeriod;
  readonly mark: AffiliationMark;
  readonly steps: readonly AffiliationItemStep[];
};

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
    | { readonly kind: "open"; readonly editor: AffiliationEditorState };
  readonly toast:
    | { readonly kind: "none" }
    | { readonly kind: "saved"; readonly key: number };
};

type Messages = (typeof affiliationsMessages)["de-DE"];

type Props = {
  state: AffiliationsSectionState;
  onAdd: () => void;
  editorActions: AffiliationEditorActions;
};

/**
 * The member's memberships in other associations on the profile page
 * (PRD 017), and the panel that adds one.
 */
export function AffiliationsSectionView(props: Props): ReactElement {
  const messages = useMessages(affiliationsMessages);
  return (
    <TemplateEmbedded
      content={section(props, messages)}
      overlay={dialog(props)}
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
            entry(affiliation, messages),
          )}
          emptyText={messages.section.empty}
          action={action(state.isEditable, props, messages)}
        />
      );
  }
}

function entry(affiliation: AffiliationItem, messages: Messages): HistoryEntry {
  return {
    id: affiliation.id,
    record: {
      name: affiliation.name,
      href: affiliation.mark.href,
      mark: recordMark(affiliation.mark),
    },
    period: period(affiliation.period, messages),
    steps: affiliation.steps.map(({ semester, title, note }) => ({
      date: semester,
      title,
      note,
    })),
  };
}

function period(value: AffiliationPeriod, messages: Messages): string {
  switch (value.kind) {
    case "unknown":
      return "";
    case "since":
      return messages.section.since(value.semester);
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

function dialog(props: Props): ReactNode {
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
