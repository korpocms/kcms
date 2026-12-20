import type { ReactElement, ReactNode } from "react";
import { page } from "./template-centered-content.css.ts";

/**
 * A page that shows one piece of content in its centre, horizontally and
 * vertically, such as an empty state or a short message.
 */
export function TemplateCenteredContent(props: {
  content: ReactNode;
}): ReactElement {
  return <div className={page}>{props.content}</div>;
}
