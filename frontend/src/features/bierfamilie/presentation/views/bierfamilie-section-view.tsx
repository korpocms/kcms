import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import {
  type Format,
  useFormat,
} from "../../../../core/i18n/public-api/format";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import { AtomSelect } from "../../../../design-system/atoms/select/atom-select.tsx";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import { AtomToast } from "../../../../design-system/atoms/toast/atom-toast.tsx";
import type { ToastState } from "../../../../design-system/atoms/toast/state/toast-state.ts";
import { MolDateField } from "../../../../design-system/molecules/date-field/mol-date-field.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { OrgDataSection } from "../../../../design-system/organisms/data-section/org-data-section.tsx";
import { OrgEditDialog } from "../../../../design-system/organisms/edit-dialog/org-edit-dialog.tsx";
import {
  OrgPersonGrid,
  type PersonGridPerson,
} from "../../../../design-system/organisms/person-grid/org-person-grid.tsx";
import { TemplateEmbedded } from "../../../../design-system/templates/embedded/template-embedded.tsx";
import { bierfamilieMessages } from "../messages/bierfamilie-messages";

/**
 * A Leibbursch or a Leibfux: the member, the display name, and the day of
 * the form YYYY-MM-DD the link began.
 */
export type RelativeState = {
  readonly memberId: string;
  readonly name: string;
  readonly since: string;
};

/** What went wrong with the last save, shown in the panel. */
export type LeibburschProblem =
  | "none"
  | "unknown-member"
  | "self-as-leibbursch"
  | "leibfux-as-leibbursch"
  | "missing-since"
  | "failed";

/**
 * What the Bierfamilie section shows: the section, hidden when the caller
 * may not see it, the panel that changes the Leibbursch, and the toast of
 * the last save, which stays after the panel closed.
 */
export type BierfamilieSectionState = {
  readonly section:
    | { readonly kind: "loading" }
    | { readonly kind: "failed" }
    | { readonly kind: "hidden" }
    | {
        readonly kind: "loaded";
        readonly leibbursch:
          | { readonly kind: "none" }
          | { readonly kind: "set"; readonly relative: RelativeState };
        readonly leibfuechse: readonly RelativeState[];
        readonly isEditable: boolean;
      };
  readonly dialog:
    | { readonly kind: "closed" }
    | {
        readonly kind: "open";
        /** The chosen member, or empty for none. */
        readonly leibburschId: string;
        readonly since: string;
        readonly choices:
          | { readonly kind: "loading" }
          | { readonly kind: "failed" }
          | {
              readonly kind: "loaded";
              readonly members: readonly {
                readonly memberId: string;
                readonly name: string;
              }[];
            };
        readonly problem: LeibburschProblem;
        readonly submitState: ButtonState;
      };
  readonly toast:
    | { readonly kind: "none" }
    | { readonly kind: "saved"; readonly key: number };
};

type Messages = (typeof bierfamilieMessages)["de-DE"];

const BIERFAMILIE_GROUP = "bierfamilie";
/** The value of the option without a Leibbursch. */
const NO_LEIBBURSCH = "";

type Props = {
  state: BierfamilieSectionState;
  /** The address of a member's profile page, which app owns. */
  profileHref: (memberId: string) => string;
  onEdit: () => void;
  onLeibburschChange: (leibburschId: string) => void;
  onSinceChange: (since: string) => void;
  onSubmit: () => void;
  onClose: () => void;
};

type Loaded = Extract<BierfamilieSectionState["section"], { kind: "loaded" }>;
type Open = Extract<BierfamilieSectionState["dialog"], { kind: "open" }>;

/**
 * The member's Leibbursch and Leibfüchse on the profile page, and the
 * panel that changes the Leibbursch. Leibfüchse are never edited here:
 * they name their Leibbursch themselves.
 */
export function BierfamilieSectionView(props: Props): ReactElement {
  const messages = useMessages(bierfamilieMessages);
  const format = useFormat();
  return (
    <TemplateEmbedded
      content={section(props, messages, format)}
      overlay={dialog(props, messages)}
      toast={<AtomToast state={toastState(props.state.toast, messages)} />}
    />
  );
}

function section(props: Props, messages: Messages, format: Format): ReactNode {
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
        <OrgDataSection
          title={messages.section.title}
          rows={[]}
          action={action(state.isEditable, props, messages)}
          content={
            <OrgPersonGrid
              label={messages.section.title}
              emptyText={messages.section.empty}
              layout="row"
              groups={[
                {
                  id: BIERFAMILIE_GROUP,
                  people: [
                    ...leibbursch(state.leibbursch, props, messages, format),
                    ...state.leibfuechse.map((relative) =>
                      person(
                        relative,
                        messages.section.leibfux,
                        props.profileHref,
                        messages,
                        format,
                      ),
                    ),
                  ],
                },
              ]}
            />
          }
        />
      );
  }
}

function leibbursch(
  state: Loaded["leibbursch"],
  props: Props,
  messages: Messages,
  format: Format,
): readonly PersonGridPerson[] {
  switch (state.kind) {
    case "none":
      return [];
    case "set":
      return [
        person(
          state.relative,
          messages.section.leibbursch,
          props.profileHref,
          messages,
          format,
        ),
      ];
  }
}

function person(
  relative: RelativeState,
  relation: string,
  profileHref: Props["profileHref"],
  messages: Messages,
  format: Format,
): PersonGridPerson {
  return {
    id: relative.memberId,
    name: relative.name,
    href: profileHref(relative.memberId),
    detail: messages.section.relation(
      relation,
      format.date(new Date(`${relative.since}T00:00`), "short"),
    ),
  };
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
      return { label: messages.section.edit, onPress: props.onEdit };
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
          fields={
            <>
              {choices(state, props, messages)}
              <MolDateField
                label={messages.dialog.since}
                value={state.since}
                isRequired={state.leibburschId !== NO_LEIBBURSCH}
                error={sinceError(state.problem, messages)}
                onChange={props.onSinceChange}
              />
            </>
          }
          submitLabel={messages.dialog.save}
          cancelLabel={messages.dialog.cancel}
          submitState={state.submitState}
          onSubmit={props.onSubmit}
          onClose={props.onClose}
        />
      );
  }
}

function choices(state: Open, props: Props, messages: Messages): ReactNode {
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
        <AtomSelect
          label={messages.dialog.leibbursch}
          value={state.leibburschId}
          options={[
            { value: NO_LEIBBURSCH, label: messages.dialog.none },
            ...choices.members.map((member) => ({
              value: member.memberId,
              label: member.name,
            })),
          ]}
          onChange={props.onLeibburschChange}
        />
      );
  }
}

function sinceError(
  problem: LeibburschProblem,
  messages: Messages,
): string | undefined {
  switch (problem) {
    case "none":
    case "unknown-member":
    case "self-as-leibbursch":
    case "leibfux-as-leibbursch":
    case "failed":
      return undefined;
    case "missing-since":
      return messages.dialog.missingSince;
  }
}

function notice(problem: LeibburschProblem, messages: Messages): ReactNode {
  switch (problem) {
    case "none":
    case "missing-since":
      return null;
    case "unknown-member":
      return <MolNotice tone="danger" text={messages.dialog.unknownMember} />;
    case "self-as-leibbursch":
      return (
        <MolNotice tone="danger" text={messages.dialog.selfAsLeibbursch} />
      );
    case "leibfux-as-leibbursch":
      return (
        <MolNotice tone="danger" text={messages.dialog.leibfuxAsLeibbursch} />
      );
    case "failed":
      return <MolNotice tone="danger" text={messages.dialog.failed} />;
  }
}

function toastState(
  toast: BierfamilieSectionState["toast"],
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
