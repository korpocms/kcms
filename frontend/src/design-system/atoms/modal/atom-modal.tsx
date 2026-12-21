import type { ReactElement, ReactNode } from "react";
import { Dialog, Modal, ModalOverlay } from "react-aria-components";
import { dialog, modal, overlay } from "./atom-modal.css.ts";

/**
 * A modal dialog over a dimmed page. While it is open, focus stays inside
 * it, and Escape or a press outside it calls onClose. The label names the
 * dialog for assistive technology.
 */
export function AtomModal(props: {
  isOpen: boolean;
  label: string;
  onClose: () => void;
  children: ReactNode;
}): ReactElement {
  return (
    <ModalOverlay
      className={overlay}
      isOpen={props.isOpen}
      isDismissable={true}
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          props.onClose();
        }
      }}
    >
      <Modal className={modal}>
        <Dialog className={dialog} aria-label={props.label}>
          {props.children}
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
