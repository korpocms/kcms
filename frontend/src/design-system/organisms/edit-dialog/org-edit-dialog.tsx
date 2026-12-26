import type { ReactElement, ReactNode } from "react";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import type { ButtonState } from "../../atoms/button/state/button-state.ts";
import { AtomModal } from "../../atoms/modal/atom-modal.tsx";
import { deleteSlot, fieldList } from "./org-edit-dialog.css.ts";
import type { EditDialogPresentationRole } from "./roles/edit-dialog-presentation-role.ts";

/**
 * A dialog or side panel that edits a record: a title, an optional
 * description, an optional notice, the fields, and Cancel next to the
 * primary Save at the end. With deleteAction, a destructive button sits at
 * the start of the footer; the caller asks for confirmation before it
 * deletes. The caller opens and closes it, and validates.
 * Submitting by button or by Enter calls onSubmit once; Cancel, Escape, or
 * a press outside call onClose. While Save is pending, the fields keep
 * their input. With dropTarget, the whole dialog takes dropped files, as
 * AtomModal does.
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
  deleteAction?: { label: string; onPress: () => void };
  onSubmit: () => void;
  onClose: () => void;
  dropTarget?: {
    readonly label: string;
    readonly onDrop: (files: readonly File[]) => void;
  };
}): ReactElement {
  return (
    <AtomModal
      dropTarget={props.dropTarget}
      isOpen={props.isOpen}
      title={props.title}
      description={props.description}
      presentation={props.presentation ?? "dialog"}
      onSubmit={props.onSubmit}
      onClose={props.onClose}
      footer={
        <>
          {props.deleteAction !== undefined && (
            <div className={deleteSlot}>
              <AtomButton
                label={props.deleteAction.label}
                appearance="danger"
                state={props.submitState === "pending" ? "disabled" : "enabled"}
                onPress={props.deleteAction.onPress}
              />
            </div>
          )}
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
