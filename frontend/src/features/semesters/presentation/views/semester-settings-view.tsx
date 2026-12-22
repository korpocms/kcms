import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import { AtomToast } from "../../../../design-system/atoms/toast/atom-toast.tsx";
import type { ToastState } from "../../../../design-system/atoms/toast/state/toast-state.ts";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { TemplateEmbedded } from "../../../../design-system/templates/embedded/template-embedded.tsx";
import { semestersMessages } from "../messages/semesters-messages";

/**
 * The form of the semester settings: the handover period in days.
 */
export type SemesterSettingsForm = {
  readonly handoverDays: string;
  /** Whether the period is no whole number from 0 to 90. */
  readonly handoverError: "none" | "invalid";
  readonly notice: "none" | "rejected" | "save-failed";
  readonly saveState: ButtonState;
};

/**
 * What the section of the semester settings shows, and the toast of the
 * last save.
 */
export type SemesterSettingsState = {
  readonly content:
    | { readonly kind: "loading" }
    | { readonly kind: "failed" }
    | { readonly kind: "loaded"; readonly form: SemesterSettingsForm };
  readonly toast:
    | { readonly kind: "none" }
    | { readonly kind: "saved"; readonly key: number };
};

type Messages = (typeof semestersMessages)["de-DE"]["settings"];

type Props = {
  state: SemesterSettingsState;
  onHandoverDaysChange: (days: string) => void;
  onSave: () => void;
};

/**
 * The title and description of the semester settings section, for the
 * page that places it.
 */
export function useSemesterSettingsIntro(): {
  title: string;
  description: string;
} {
  const messages = useMessages(semestersMessages).settings;
  return { title: messages.title, description: messages.description };
}

/**
 * The fields of the semester settings as a section of the host's
 * settings page: the handover period and saving.
 */
export function SemesterSettingsView(props: Props): ReactElement {
  const messages = useMessages(semestersMessages).settings;
  return (
    <TemplateEmbedded
      content={content(props, messages)}
      overlay={null}
      toast={<AtomToast state={toastState(props.state.toast, messages)} />}
    />
  );
}

function content(props: Props, messages: Messages): ReactNode {
  const state = props.state.content;
  switch (state.kind) {
    case "loading":
      return <AtomSkeleton shape="block" label={messages.loading} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.loadFailed} />;
    case "loaded":
      return form(state.form, props, messages);
  }
}

function form(
  form: SemesterSettingsForm,
  props: Props,
  messages: Messages,
): ReactNode {
  return (
    <>
      <MolTextField
        label={messages.handoverDays}
        value={form.handoverDays}
        hint={messages.handoverHint}
        autoComplete="off"
        error={handoverError(form.handoverError, messages)}
        onChange={props.onHandoverDaysChange}
      />
      {saveNotice(form.notice, messages)}
      <AtomButton
        label={messages.save}
        appearance="primary"
        state={form.saveState}
        onPress={props.onSave}
      />
    </>
  );
}

function handoverError(
  error: SemesterSettingsForm["handoverError"],
  messages: Messages,
): string | undefined {
  switch (error) {
    case "none":
      return undefined;
    case "invalid":
      return messages.handoverInvalid;
  }
}

function saveNotice(
  notice: SemesterSettingsForm["notice"],
  messages: Messages,
): ReactNode {
  switch (notice) {
    case "none":
      return null;
    case "rejected":
      return <MolNotice tone="danger" text={messages.rejected} />;
    case "save-failed":
      return <MolNotice tone="danger" text={messages.saveFailed} />;
  }
}

function toastState(
  toast: SemesterSettingsState["toast"],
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
