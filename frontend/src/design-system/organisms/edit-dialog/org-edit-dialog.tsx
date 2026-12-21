import type { FormEvent, ReactElement, ReactNode } from "react";
import { Form } from "react-aria-components";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import type { ButtonState } from "../../atoms/button/state/button-state.ts";
import { AtomModal } from "../../atoms/modal/atom-modal.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { actions, fieldList, form } from "./org-edit-dialog.css.ts";

/**
 * A popup that edits a few fields: a title, an optional notice, the
 * fields, and Save next to Cancel. The caller opens and closes it, and
 * validates. Submitting by button or by Enter calls onSubmit once;
 * Cancel, Escape, or a press outside call onClose.
 */
export function OrgEditDialog(props: {
  isOpen: boolean;
  title: string;
  notice?: ReactNode;
  fields: ReactNode;
  submitLabel: string;
  cancelLabel: string;
  submitState?: ButtonState;
  onSubmit: () => void;
  onClose: () => void;
}): ReactElement {
  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    props.onSubmit();
  };
  return (
    <AtomModal
      isOpen={props.isOpen}
      label={props.title}
      onClose={props.onClose}
    >
      <Form className={form} validationBehavior="aria" onSubmit={submit}>
        <AtomText text={props.title} font="title" element="h2" />
        {props.notice}
        <div className={fieldList}>{props.fields}</div>
        <div className={actions}>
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
        </div>
      </Form>
    </AtomModal>
  );
}
