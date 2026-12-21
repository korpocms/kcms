import type { ReactElement, ReactNode } from "react";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import type { ButtonState } from "../../atoms/button/state/button-state.ts";
import { AtomModal } from "../../atoms/modal/atom-modal.tsx";
import { fieldList } from "./org-edit-dialog.css.ts";
import type { EditDialogPresentationRole } from "./roles/edit-dialog-presentation-role.ts";

/**
 * A dialog or side panel that edits a record: a title, an optional
 * description, an optional notice, the fields, and Cancel next to the
 * primary Save at the end. The caller opens and closes it, and validates.
 * Submitting by button or by Enter calls onSubmit once; Cancel, Escape, or
 * a press outside call onClose. While Save is pending, the fields keep
 * their input.
 */
export function OrgEditDialog(props: {
  isOpen: boolean;
  title: string;
  description?: string;
  presentation?: EditDialogPresentationRole;
  notice?: ReactNode;
  fields: ReactNode;
  submitLabel: string;
  cancelLabel: string;
  submitState?: ButtonState;
  onSubmit: () => void;
  onClose: () => void;
}): ReactElement {
  return (
    <AtomModal
      isOpen={props.isOpen}
      title={props.title}
      description={props.description}
      presentation={props.presentation ?? "dialog"}
      onSubmit={props.onSubmit}
      onClose={props.onClose}
      footer={
        <>
          <AtomButton
            label={props.cancelLabel}
            appearance="secondary"
            onPress={props.onClose}
          />
          <AtomButton
            label={props.submitLabel}
            type="submit"
            appearance="primary"
            state={props.submitState ?? "enabled"}
          />
        </>
      }
    >
      <div className={fieldList}>
        {props.notice}
        {props.fields}
      </div>
    </AtomModal>
  );
}
