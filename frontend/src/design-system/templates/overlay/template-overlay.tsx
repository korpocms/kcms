import type { ReactElement, ReactNode } from "react";

/**
 * What one feature lays over the screen of another, such as a side panel
 * that edits a record of the screen below, and the toast that stays
 * after the panel closed. It adds no layout of its own: the panel and
 * the toast place themselves over the screen.
 */
export function TemplateOverlay(props: {
  overlay: ReactNode;
  toast: ReactNode;
}): ReactElement {
  return (
    <>
      {props.overlay}
      {props.toast}
    </>
  );
}
