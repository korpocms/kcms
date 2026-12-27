import {
  type ReactElement,
  type ReactNode,
  useLayoutEffect,
  useId,
  useRef,
} from "react";
import { Heading } from "react-aria-components";
import {
  body,
  card,
  description,
  expandedBody,
  footer,
  glyphs as glyphsClass,
  header,
  title,
  titles,
} from "./atom-panel.css.ts";

/**
 * A card that stands beside the page and is used alongside it: a title,
 * an optional description below it, glyph actions at the end of the
 * title's row, a body that scrolls on its own, and a footer with actions.
 * It takes the focus when it mounts, so a screen reader announces it, and
 * gives it back to where it was when it unmounts with the focus inside;
 * Escape in it calls onClose. isExpanded gives
 * the body the wider margins of a page, for a panel as wide as one.
 */
export function AtomPanel(props: {
  title: string;
  description?: string;
  isExpanded?: boolean;
  onClose: () => void;
  glyphs?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}): ReactElement {
  const titleId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const cardRef = useRef<HTMLElement>(null);
  // A layout effect, so the cleanup still finds the focus inside the card
  // before the card leaves the page.
  useLayoutEffect(() => {
    const previous = document.activeElement;
    headingRef.current?.focus({ preventScroll: true });
    const element = cardRef.current;
    return () => {
      if (
        element?.contains(document.activeElement) === true &&
        previous instanceof HTMLElement
      ) {
        previous.focus({ preventScroll: true });
      }
    };
  }, []);
  return (
    <section
      ref={cardRef}
      className={card}
      aria-labelledby={titleId}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !event.defaultPrevented) {
          event.preventDefault();
          props.onClose();
        }
      }}
    >
      <div className={header}>
        <div className={titles}>
          <Heading
            level={2}
            id={titleId}
            ref={headingRef}
            className={title}
            tabIndex={-1}
          >
            {props.title}
          </Heading>
          {props.description !== undefined && (
            <p className={description}>{props.description}</p>
          )}
        </div>
        <div className={glyphsClass}>{props.glyphs}</div>
      </div>
      <div
        className={`${body} ${props.isExpanded === true ? expandedBody : ""}`}
      >
        {props.children}
      </div>
      {props.footer !== undefined && props.footer !== null && (
        <div className={footer}>{props.footer}</div>
      )}
    </section>
  );
}
