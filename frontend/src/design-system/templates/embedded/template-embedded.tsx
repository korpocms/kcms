import type { ReactElement, ReactNode } from "react";

/**
 * What one feature places into another feature's screen: a section
 * within the host's layout, the dialog or panel that edits it, and its
 * toast, which stays after the panel closed. It adds no layout of its
 * own: the host places the content, and the panel and the toast place
 * themselves over the screen.
 */
export function TemplateEmbedded(props: {
  content: ReactNode;
  overlay: ReactNode;
  toast: ReactNode;
}): ReactElement {
  return (
    <>
      {props.content}
      {props.overlay}
      {props.toast}
    </>
  );
}
