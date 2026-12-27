import {
  type DragEvent,
  type FormEvent,
  type ReactElement,
  type ReactNode,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  Dialog,
  Form,
  Heading,
  Modal,
  ModalOverlay,
} from "react-aria-components";
import { glyphSvgProps } from "../../icons/glyph-svg.ts";
import { glyphs } from "../../icons/glyphs.ts";
import {
  body,
  description,
  dialog,
  dropArea,
  dropGlyph,
  dropLabel,
  dropLayer,
  footer,
  frame,
  header,
  modals,
  overlays,
  title,
  titleRow,
} from "./atom-modal.css.ts";
import type { ModalPresentationRole } from "./roles/modal-presentation-role.ts";

/**
 * A modal over a dimmed page: a title, an optional muted description, the
 * body, and a footer with its actions at the end. leading, such as the
 * date of an event, stands before the title. actions, such as
 * glyph buttons of a viewer, sit at the end of the title's row. While it is open, focus
 * stays inside it. Escape calls onClose, and so does a press outside,
 * except for an alert. The body scrolls on its own, so the title and the
 * footer stay in view. With onSubmit, body and footer form one form:
 * a submit button or Enter in a field calls onSubmit once. With
 * onPressOutside, a press outside calls it instead of onClose, such as
 * for a panel on top of another that closes both. With dropTarget, the
 * whole modal takes files dropped on it: while files are dragged over
 * it, a layer covers it with the label, such as "Zum Hinzufügen
 * loslassen", and a drop calls onDrop.
 */
export function AtomModal(props: {
  isOpen: boolean;
  title: string;
  description?: string;
  presentation?: ModalPresentationRole;
  children?: ReactNode;
  leading?: ReactNode;
  actions?: ReactNode;
  footer?: ReactNode;
  onSubmit?: () => void;
  onClose: () => void;
  onPressOutside?: () => void;
  dropTarget?: {
    readonly label: string;
    readonly onDrop: (files: readonly File[]) => void;
  };
}): ReactElement {
  const presentation = props.presentation ?? "dialog";
  const descriptionId = useId();
  const onSubmit = props.onSubmit;
  const onPressOutside = props.onPressOutside;
  const content = (
    <>
      <div className={header}>
        <div className={titleRow}>
          {props.leading}
          <Heading slot="title" level={2} className={title}>
            {props.title}
          </Heading>
          {props.actions}
        </div>
        {props.description !== undefined && (
          <p id={descriptionId} className={description}>
            {props.description}
          </p>
        )}
      </div>
      {props.children !== undefined && <ModalBody>{props.children}</ModalBody>}
      {props.footer !== undefined && (
        <div className={footer}>{props.footer}</div>
      )}
    </>
  );
  return (
    <ModalOverlay
      className={overlays[presentation]}
      isOpen={props.isOpen}
      isDismissable={presentation !== "alert"}
      shouldCloseOnInteractOutside={
        onPressOutside === undefined
          ? undefined
          : (element) => {
              // A press in another overlay, such as a popover opened from
              // this modal, is not outside; only one on the page is.
              if (
                element.closest('[role="dialog"], [role="alertdialog"]') ===
                null
              ) {
                onPressOutside();
              }
              return false;
            }
      }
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
          <DropTarget dropTarget={props.dropTarget}>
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
          </DropTarget>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}

/**
 * The area of a modal that takes dropped files, covered by a layer while
 * files are dragged over it; without dropTarget it is the content alone.
 */
function DropTarget(props: {
  dropTarget:
    | {
        readonly label: string;
        readonly onDrop: (files: readonly File[]) => void;
      }
    | undefined;
  children: ReactNode;
}): ReactElement {
  // Entering a child leaves its parent first, so the area counts the
  // elements the drag is over and keeps the layer until it left them all.
  const depth = useRef(0);
  const [isOver, setOver] = useState(false);
  const dropTarget = props.dropTarget;
  if (dropTarget === undefined) {
    return <>{props.children}</>;
  }
  const carriesFiles = (event: DragEvent): boolean =>
    event.dataTransfer.types.includes("Files");
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: dropping files is an addition; the modal's own controls choose them too
    <div
      className={dropArea}
      onDragEnter={(event) => {
        if (!carriesFiles(event)) {
          return;
        }
        event.preventDefault();
        depth.current += 1;
        setOver(true);
      }}
      onDragOver={(event) => {
        if (!carriesFiles(event)) {
          return;
        }
        // Without this, the browser would open a file dropped here.
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
      }}
      onDragLeave={() => {
        depth.current = Math.max(0, depth.current - 1);
        if (depth.current === 0) {
          setOver(false);
        }
      }}
      onDrop={(event) => {
        if (!carriesFiles(event)) {
          return;
        }
        event.preventDefault();
        depth.current = 0;
        setOver(false);
        const files = [...event.dataTransfer.files];
        if (files.length > 0) {
          dropTarget.onDrop(files);
        }
      }}
    >
      {props.children}
      {isOver && (
        <div className={dropLayer} aria-hidden="true">
          <svg className={dropGlyph} {...glyphSvgProps(glyphs.upload)} />
          <span className={dropLabel}>{dropTarget.label}</span>
        </div>
      )}
    </div>
  );
}

/**
 * The body of a modal. While its content scrolls, it takes focus, so the
 * keyboard can scroll it even when it holds no control, such as a record
 * that is only read.
 */
function ModalBody(props: { children: ReactNode }): ReactElement {
  const ref = useRef<HTMLDivElement>(null);
  const [scrolls, setScrolls] = useState(false);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) {
      return;
    }
    const measure = () =>
      setScrolls(element.scrollHeight > element.clientHeight);
    measure();
    // ponytail: watches the body and its first-level children; content
    // added later only counts once something resizes.
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    for (const child of element.children) {
      observer.observe(child);
    }
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className={body} tabIndex={scrolls ? 0 : undefined}>
      {props.children}
    </div>
  );
}
