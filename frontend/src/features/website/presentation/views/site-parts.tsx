import type { ReactElement } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { AtomToast } from "../../../../design-system/atoms/toast/atom-toast.tsx";
import type { ToastState } from "../../../../design-system/atoms/toast/state/toast-state.ts";
import { OrgConfirmDialog } from "../../../../design-system/organisms/confirm-dialog/org-confirm-dialog.tsx";
import { siteMessages } from "../messages/site-messages";

/** Whether someone is about to lose unsaved changes. */
export type LeaveDialog = "closed" | "open";

/** What just succeeded; key names one occurrence. */
export type SavedToast =
  | { readonly kind: "none" }
  | { readonly kind: "saved"; readonly key: string };

/**
 * What the navigation and the settings of the site share: the question
 * before unsaved changes are lost, and the toast after saving.
 */
export function SiteOverlays(props: {
  leaveDialog: LeaveDialog;
  toast: SavedToast;
  onLeave: () => void;
  onStay: () => void;
}): ReactElement {
  const messages = useMessages(siteMessages);
  return (
    <>
      <OrgConfirmDialog
        isOpen={props.leaveDialog === "open"}
        title={messages.leave.title}
        description={messages.leave.description}
        confirmLabel={messages.leave.confirm}
        cancelLabel={messages.leave.stay}
        onConfirm={props.onLeave}
        onClose={props.onStay}
      />
      <AtomToast state={toastState(props.toast, messages.saved)} />
    </>
  );
}

function toastState(toast: SavedToast, message: string): ToastState {
  switch (toast.kind) {
    case "none":
      return { status: "none" };
    case "saved":
      return { status: "shown", key: toast.key, message };
  }
}

/** The text at a field when its value is invalid, or undefined. */
export function invalidText(
  error: "none" | "invalid",
  text: string,
): string | undefined {
  switch (error) {
    case "none":
      return undefined;
    case "invalid":
      return text;
  }
}
