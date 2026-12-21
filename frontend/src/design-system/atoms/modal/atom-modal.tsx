import {
  type FormEvent,
  type ReactElement,
  type ReactNode,
  useId,
} from "react";
import {
  Dialog,
  Form,
  Heading,
  Modal,
  ModalOverlay,
} from "react-aria-components";
import {
  body,
  description,
  dialog,
  footer,
  frame,
  header,
  modals,
  overlays,
  title,
} from "./atom-modal.css.ts";
import type { ModalPresentationRole } from "./roles/modal-presentation-role.ts";

/**
 * A modal over a dimmed page: a title, an optional muted description, the
 * body, and a footer with its actions at the end. While it is open, focus
 * stays inside it. Escape calls onClose, and so does a press outside,
 * except for an alert. The body scrolls on its own, so the title and the
 * footer stay in view. With onSubmit, body and footer form one form:
 * a submit button or Enter in a field calls onSubmit once.
 */
export function AtomModal(props: {
  isOpen: boolean;
  title: string;
  description?: string;
  presentation?: ModalPresentationRole;
  children?: ReactNode;
  footer: ReactNode;
  onSubmit?: () => void;
  onClose: () => void;
}): ReactElement {
  const presentation = props.presentation ?? "dialog";
  const descriptionId = useId();
  const onSubmit = props.onSubmit;
  const content = (
    <>
      <div className={header}>
        <Heading slot="title" className={title}>
          {props.title}
        </Heading>
        {props.description !== undefined && (
          <p id={descriptionId} className={description}>
            {props.description}
          </p>
        )}
      </div>
      {props.children !== undefined && (
        <div className={body}>{props.children}</div>
      )}
      <div className={footer}>{props.footer}</div>
    </>
  );
  return (
    <ModalOverlay
      className={overlays[presentation]}
      isOpen={props.isOpen}
      isDismissable={presentation !== "alert"}
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          props.onClose();
        }
      }}
    >
      <Modal className={modals[presentation]}>
        <Dialog
          className={dialog}
          role={presentation === "alert" ? "alertdialog" : "dialog"}
          aria-describedby={
            props.description === undefined ? undefined : descriptionId
          }
        >
          {onSubmit === undefined ? (
            <div className={frame}>{content}</div>
          ) : (
            <Form
              className={frame}
              validationBehavior="aria"
              onSubmit={(event: FormEvent<HTMLFormElement>) => {
                event.preventDefault();
                onSubmit();
              }}
            >
              {content}
            </Form>
          )}
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
