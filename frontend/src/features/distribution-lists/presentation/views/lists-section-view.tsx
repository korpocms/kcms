import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import { AtomToast } from "../../../../design-system/atoms/toast/atom-toast.tsx";
import type { ToastState } from "../../../../design-system/atoms/toast/state/toast-state.ts";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import {
  OrgSwitchSection,
  type SwitchSectionRow,
} from "../../../../design-system/organisms/switch-section/org-switch-section.tsx";
import { TemplateEmbedded } from "../../../../design-system/templates/embedded/template-embedded.tsx";
import { distributionListsMessages } from "../messages/distribution-lists-messages";

/**
 * A Verteiler on the profile: a switch, or a text that says how the
 * member stands to it, addressed to the member on their own profile.
 */
export type ListsSectionRow = {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  readonly standing:
    | { readonly kind: "switch"; readonly isOn: boolean }
    | {
        readonly kind: "text";
        readonly text:
          | "own-on"
          | "own-off"
          | "own-on-by-hand"
          | "own-off-by-hand"
          | "other-on"
          | "other-off"
          | "other-on-by-hand"
          | "other-off-by-hand";
      };
};

/**
 * Why the last choice was not saved, if it was not: the rule for the
 * member changed meanwhile, or the request failed.
 */
export type ListsSectionNotice = "none" | "outdated" | "failed";

/**
 * What the section "Verteiler" shows: the section, hidden when there is
 * nothing to show, why the last choice was not saved, and the toast of
 * the last one that was.
 */
export type ListsSectionState = {
  readonly section:
    | { readonly kind: "loading" }
    | { readonly kind: "failed" }
    | { readonly kind: "hidden" }
    | { readonly kind: "loaded"; readonly rows: readonly ListsSectionRow[] };
  readonly notice: ListsSectionNotice;
  readonly toast:
    | { readonly kind: "none" }
    | { readonly kind: "saved"; readonly key: number };
};

type Messages = (typeof distributionListsMessages)["de-DE"]["profile"];

type Props = {
  state: ListsSectionState;
  onSwitch: (listId: string, on: boolean) => void;
};

/**
 * The Verteiler a member can be on, on the profile page, with a switch for
 * each the caller may join and leave.
 */
export function ListsSectionView(props: Props): ReactElement {
  const messages = useMessages(distributionListsMessages).profile;
  return (
    <TemplateEmbedded
      content={section(props, messages)}
      overlay={null}
      toast={<AtomToast state={toastState(props.state.toast, messages)} />}
    />
  );
}

function section(props: Props, messages: Messages): ReactNode {
  const state = props.state.section;
  switch (state.kind) {
    case "loading":
      return <AtomSkeleton shape="block" label={messages.loading} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.loadFailed} />;
    case "hidden":
      return null;
    case "loaded":
      return (
        <OrgSwitchSection
          title={messages.title}
          notice={notice(props.state.notice, messages)}
          rows={state.rows.map((row) => ({
            id: row.id,
            label: row.name,
            description: row.description,
            value: value(row, props, messages),
          }))}
        />
      );
  }
}

function value(
  row: ListsSectionRow,
  props: Props,
  messages: Messages,
): SwitchSectionRow["value"] {
  switch (row.standing.kind) {
    case "switch":
      return {
        kind: "switch",
        isSelected: row.standing.isOn,
        onChange: (on) => props.onSwitch(row.id, on),
      };
    case "text":
      return { kind: "text", text: messages.standing[row.standing.text] };
  }
}

function notice(problem: ListsSectionNotice, messages: Messages): ReactNode {
  switch (problem) {
    case "none":
      return null;
    case "outdated":
    case "failed":
      return <MolNotice tone="danger" text={messages.notices[problem]} />;
  }
}

function toastState(
  toast: ListsSectionState["toast"],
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
