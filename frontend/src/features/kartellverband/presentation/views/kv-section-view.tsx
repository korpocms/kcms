import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import { AtomToast } from "../../../../design-system/atoms/toast/atom-toast.tsx";
import type { ToastState } from "../../../../design-system/atoms/toast/state/toast-state.ts";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { OrgDataSection } from "../../../../design-system/organisms/data-section/org-data-section.tsx";
import { OrgEditDialog } from "../../../../design-system/organisms/edit-dialog/org-edit-dialog.tsx";
import { TemplateEmbedded } from "../../../../design-system/templates/embedded/template-embedded.tsx";
import { kartellverbandMessages } from "../messages/kartellverband-messages";

/**
 * What the KV section shows: the section, hidden when the caller may not
 * see it, the popup that edits the number, and the toast of the last
 * save, which stays after the popup closed.
 */
export type KvSectionState = {
  readonly section:
    | { readonly kind: "loading" }
    | { readonly kind: "failed" }
    | { readonly kind: "hidden" }
    | {
        readonly kind: "loaded";
        readonly number:
          | { readonly kind: "none" }
          | {
              readonly kind: "set";
              readonly kvNumber: string;
              readonly link: string;
            };
        readonly isEditable: boolean;
      };
  readonly dialog:
    | { readonly kind: "closed" }
    | {
        readonly kind: "open";
        readonly value: string;
        readonly problem: "none" | "malformed" | "taken" | "failed";
        readonly submitState: ButtonState;
      };
  readonly toast:
    | { readonly kind: "none" }
    | { readonly kind: "saved"; readonly key: number };
};

type Messages = (typeof kartellverbandMessages)["de-DE"];

type Props = {
  state: KvSectionState;
  onEdit: () => void;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onClose: () => void;
};

type Loaded = Extract<KvSectionState["section"], { kind: "loaded" }>;

/**
 * The member's KV number on the profile page, with the link to the
 * member's page in the KV's internal area, and the popup that changes it.
 */
export function KvSectionView(props: Props): ReactElement {
  const messages = useMessages(kartellverbandMessages);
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
        <OrgDataSection
          title={messages.section.title}
          rows={[
            {
              label: messages.section.kvNumber,
              value: value(state.number, messages),
            },
          ]}
          links={links(state.number, messages)}
          action={action(state.isEditable, props, messages)}
        />
      );
  }
}

function value(number: Loaded["number"], messages: Messages): string {
  switch (number.kind) {
    case "none":
      return messages.section.notGiven;
    case "set":
      return number.kvNumber;
  }
}

function links(
  number: Loaded["number"],
  messages: Messages,
): readonly { label: string; href: string }[] {
  switch (number.kind) {
    case "none":
      return [];
    case "set":
      return [{ label: messages.section.kvIntern, href: number.link }];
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
          notice={notice(state.problem, messages)}
          fields={
            <MolTextField
              label={messages.section.kvNumber}
              value={state.value}
              hint={messages.dialog.hint}
              autoComplete="off"
              error={fieldError(state.problem, messages)}
              onChange={props.onChange}
            />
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

function fieldError(
  problem: "none" | "malformed" | "taken" | "failed",
  messages: Messages,
): string | undefined {
  switch (problem) {
    case "none":
    case "failed":
      return undefined;
    case "malformed":
      return messages.dialog.malformed;
    case "taken":
      return messages.dialog.taken;
  }
}

function notice(
  problem: "none" | "malformed" | "taken" | "failed",
  messages: Messages,
): ReactNode {
  switch (problem) {
    case "none":
    case "malformed":
    case "taken":
      return null;
    case "failed":
      return <MolNotice tone="danger" text={messages.dialog.failed} />;
  }
}

function toastState(
  toast: KvSectionState["toast"],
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
