import type { FormEvent, ReactElement, ReactNode } from "react";
import { Form } from "react-aria-components";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import type { ButtonState } from "../../atoms/button/state/button-state.ts";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import type { TextElementRole } from "../../atoms/text/roles/text-element-role.ts";
import { fields, form, heading } from "./org-form.css.ts";

/**
 * A form with a title, an optional description and notice, its fields,
 * and one submit button. Submitting by button or by Enter in a field calls
 * onSubmit once; the page does not reload. The caller validates and passes
 * errors to the fields, so the browser's own validation messages never
 * appear. The notice, such as why the last submission failed, sits between
 * the title and the fields, where it is read before the fields again.
 * The footer, such as a link to another page, sits below the button.
 */
export function OrgForm(props: {
  title: string;
  description?: string;
  titleElement?: TextElementRole;
  notice?: ReactNode;
  fields: ReactNode;
  submitLabel: string;
  submitState?: ButtonState;
  onSubmit: () => void;
  footer?: ReactNode;
}): ReactElement {
  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    props.onSubmit();
  };
  return (
    <Form className={form} validationBehavior="aria" onSubmit={submit}>
      <div className={heading}>
        <AtomText
          text={props.title}
          font="title"
          element={props.titleElement ?? "h2"}
        />
        {props.description !== undefined && (
          <AtomText
            text={props.description}
            font="body"
            color="muted"
            element="p"
          />
        )}
      </div>
      {props.notice}
      <div className={fields}>{props.fields}</div>
      <AtomButton
        label={props.submitLabel}
        type="submit"
        appearance="primary"
        state={props.submitState ?? "enabled"}
      />
      {props.footer}
    </Form>
  );
}
