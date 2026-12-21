import type { ReactElement } from "react";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import type { ButtonState } from "../../atoms/button/state/button-state.ts";
import { AtomModal } from "../../atoms/modal/atom-modal.tsx";

/**
 * Asks before a destructive action. The title asks the question, such as
 * "Delete this member?"; the description names the record and the
 * consequence. Cancel has the focus when it opens, so Enter does no harm;
 * the confirm button has the danger appearance. Cancel or Escape call
 * onClose; a press outside does nothing. While the action runs, the
 * confirm button is pending.
 */
export function OrgConfirmDialog(props: {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  confirmState?: ButtonState;
  onConfirm: () => void;
  onClose: () => void;
}): ReactElement {
  return (
    <AtomModal
      isOpen={props.isOpen}
      title={props.title}
      description={props.description}
      presentation="alert"
      onClose={props.onClose}
      footer={
        <>
          <AtomButton
            label={props.cancelLabel}
            appearance="secondary"
            onPress={props.onClose}
            autoFocus={true}
          />
          <AtomButton
            label={props.confirmLabel}
            appearance="danger"
            state={props.confirmState ?? "enabled"}
            onPress={props.onConfirm}
          />
        </>
      }
    />
  );
}
