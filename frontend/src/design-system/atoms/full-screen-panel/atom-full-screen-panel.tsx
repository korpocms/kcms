import type { MouseEvent, ReactElement, ReactNode } from "react";
import {
  Button,
  Dialog,
  DialogTrigger,
  Modal,
  ModalOverlay,
} from "react-aria-components";
import { glyphSvgProps } from "../../icons/glyph-svg.ts";
import { glyphs } from "../../icons/glyphs.ts";
import {
  body,
  dialog,
  dot,
  footer,
  glyph,
  glyphSlot,
  header,
  headerContent,
  iconButton,
  modal,
  overlay,
} from "./atom-full-screen-panel.css.ts";

/**
 * An icon button that opens a panel over the whole screen, such as the
 * navigation on a phone. label names the button and the panel; with
 * badgeLabel a dot marks the button and badgeLabel is its name for
 * assistive technology ("Menü, 3 offene Registrierungen"). Escape, the
 * close button and a pressed link inside call onOpenChange(false); focus
 * returns to the button.
 */
export function AtomFullScreenPanel(props: {
  label: string;
  badgeLabel?: string;
  closeLabel: string;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  header: ReactNode;
  children: ReactNode;
  footer: ReactNode;
}): ReactElement {
  // A pressed link leads elsewhere, so the panel closes, also when the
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
    <DialogTrigger isOpen={props.isOpen} onOpenChange={props.onOpenChange}>
      <Button
        className={iconButton}
        aria-label={props.badgeLabel ?? props.label}
      >
        <span className={glyphSlot}>
          <svg className={glyph} {...glyphSvgProps(glyphs.menu)} />
          {props.badgeLabel !== undefined && (
            <span className={dot} aria-hidden="true" />
          )}
        </span>
      </Button>
      <ModalOverlay className={overlay}>
        <Modal className={modal}>
          <Dialog
            className={dialog}
            aria-label={props.label}
            onClickCapture={closeOnLink}
          >
            <div className={header}>
              <div className={headerContent}>{props.header}</div>
              <Button
                className={iconButton}
                aria-label={props.closeLabel}
                onPress={() => props.onOpenChange(false)}
              >
                <svg className={glyph} {...glyphSvgProps(glyphs.close)} />
              </Button>
            </div>
            <div className={body}>{props.children}</div>
            <div className={footer}>{props.footer}</div>
          </Dialog>
        </Modal>
      </ModalOverlay>
    </DialogTrigger>
  );
}
