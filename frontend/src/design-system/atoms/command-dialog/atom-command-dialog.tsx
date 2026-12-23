import type { MouseEvent, ReactElement, ReactNode } from "react";
import { Dialog, Modal, ModalOverlay } from "react-aria-components";
import { dialog, modal, overlay } from "./atom-command-dialog.css.ts";

/**
 * A dialog to find something and go there, such as a search over the
 * whole app: a panel near the top of the screen over a dimmed page, and
 * on a phone the whole screen. label names it for assistive technology.
 * While it is open, focus stays inside it. Escape, a press outside, and a
 * pressed link inside call onOpenChange(false); focus then returns to
 * where it was before.
 */
export function AtomCommandDialog(props: {
  label: string;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  children: ReactNode;
}): ReactElement {
  // A pressed link leads elsewhere, so the dialog closes, also when the
  // app handles the navigation itself.
  const closeOnLink = (event: MouseEvent<HTMLElement>) => {
    if (
      event.target instanceof Element &&
      event.target.closest("a[href]") !== null
    ) {
      props.onOpenChange(false);
    }
  };
  return (
    <ModalOverlay
      className={overlay}
      isOpen={props.isOpen}
      onOpenChange={props.onOpenChange}
      isDismissable
    >
      <Modal className={modal}>
        <Dialog
          className={dialog}
          aria-label={props.label}
          onClickCapture={closeOnLink}
        >
          {props.children}
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
