import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { AtomToast } from "../../../../design-system/atoms/toast/atom-toast.tsx";
import type { ToastState } from "../../../../design-system/atoms/toast/state/toast-state.ts";
import {
  type ImageRemoval,
  MolImageUpload,
} from "../../../../design-system/molecules/image-upload/mol-image-upload.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { TemplateEmbedded } from "../../../../design-system/templates/embedded/template-embedded.tsx";
import { associationMessages } from "../messages/association-messages";

/**
 * The current favicon, and replacing or removing it.
 */
export type FaviconForm = {
  readonly favicon:
    | { readonly kind: "none" }
    | { readonly kind: "set"; readonly url: string };
  readonly notice: "none" | "unreadable" | "upload-failed" | "remove-failed";
  /** The change that is being saved; until then, no other can start. */
  readonly change: "none" | "uploading" | "removing";
};

/**
 * What the favicon shows below the form of the general settings, and the
 * toast of the last change. While the settings load or could not be
 * loaded, the form says so for both.
 */
export type FaviconState = {
  readonly content:
    | { readonly kind: "unavailable" }
    | { readonly kind: "loaded"; readonly form: FaviconForm };
  readonly toast:
    | { readonly kind: "none" }
    | { readonly kind: "saved" | "removed"; readonly key: number };
};

type Messages = (typeof associationMessages)["de-DE"]["favicon"];

type Props = {
  state: FaviconState;
  onSelect: (file: Blob) => void;
  onRemove: () => void;
};

/**
 * The favicon as a part of the general settings section: the current one
 * and buttons that replace or remove it, which saves at once.
 */
export function FaviconView(props: Props): ReactElement {
  const messages = useMessages(associationMessages).favicon;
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
    case "unavailable":
      return null;
    case "loaded":
      return form(state.form, props, messages);
  }
}

function form(form: FaviconForm, props: Props, messages: Messages): ReactNode {
  return (
    <>
      <AtomText text={messages.title} font="label" element="h3" />
      <AtomText
        text={messages.description}
        font="body-small"
        color="muted"
        element="p"
      />
      <MolImageUpload
        picture={picture(form.favicon, messages)}
        emptyText={messages.empty}
        uploadLabel={uploadLabel(form, messages)}
        state={uploadState(form.change)}
        onSelect={props.onSelect}
        removal={removal(form, props, messages)}
      />
      {changeNotice(form.notice, messages)}
    </>
  );
}

function picture(
  favicon: FaviconForm["favicon"],
  messages: Messages,
): { src: string; alt: string } | undefined {
  switch (favicon.kind) {
    case "none":
      return undefined;
    case "set":
      return { src: favicon.url, alt: messages.current };
  }
}

function uploadLabel(form: FaviconForm, messages: Messages): string {
  switch (form.change) {
    case "uploading":
      return messages.uploading;
    case "none":
    case "removing":
      switch (form.favicon.kind) {
        case "none":
          return messages.choose;
        case "set":
          return messages.replace;
      }
  }
}

function uploadState(change: FaviconForm["change"]): "enabled" | "disabled" {
  switch (change) {
    case "none":
      return "enabled";
    case "uploading":
    case "removing":
      return "disabled";
  }
}

function removal(
  form: FaviconForm,
  props: Props,
  messages: Messages,
): ImageRemoval | undefined {
  switch (form.favicon.kind) {
    case "none":
      return undefined;
    case "set":
      return {
        ...removalButton(form.change, messages),
        onRemove: props.onRemove,
      };
  }
}

function removalButton(
  change: FaviconForm["change"],
  messages: Messages,
): Pick<ImageRemoval, "label" | "state"> {
  switch (change) {
    case "none":
      return { label: messages.remove, state: "enabled" };
    case "uploading":
      return { label: messages.remove, state: "disabled" };
    case "removing":
      return { label: messages.removing, state: "pending" };
  }
}

function changeNotice(
  notice: FaviconForm["notice"],
  messages: Messages,
): ReactNode {
  switch (notice) {
    case "none":
      return null;
    case "unreadable":
      return <MolNotice tone="danger" text={messages.unreadable} />;
    case "upload-failed":
      return <MolNotice tone="danger" text={messages.uploadFailed} />;
    case "remove-failed":
      return <MolNotice tone="danger" text={messages.removeFailed} />;
  }
}

function toastState(
  toast: FaviconState["toast"],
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
    case "removed":
      return {
        status: "shown",
        key: String(toast.key),
        message: messages.removed,
      };
  }
}
