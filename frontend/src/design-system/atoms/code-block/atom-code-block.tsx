import type { ReactElement } from "react";
import { code, frame } from "./atom-code-block.css.ts";

/**
 * A block of code or data, such as formatted JSON, shown exactly as given:
 * spaces and line breaks are kept, in the monospace font. It never widens
 * its container; longer lines scroll sideways. Keyboard users reach it
 * with the tab key and scroll it with the arrow keys, so it is a figure
 * named by label, such as "Kontext". A figure, not a region: a page may
 * show several blocks with the same name, which landmarks must not have.
 */
export function AtomCodeBlock(props: {
  code: string;
  label: string;
}): ReactElement {
  return (
    <figure
      className={frame}
      aria-label={props.label}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable region must be focusable, so keyboard users can scroll it (WCAG 2.1.1).
      tabIndex={0}
    >
      <pre className={code}>{props.code}</pre>
    </figure>
  );
}
