import type { ReactElement, ReactNode } from "react";
import { card, page } from "./template-centered-content.css.ts";

/**
 * A page that shows one piece of content on a card in its centre,
 * horizontally and vertically, such as a form or a short message.
 */
export function TemplateCenteredContent(props: {
  content: ReactNode;
}): ReactElement {
  return (
    <div className={page}>
      <div className={card}>{props.content}</div>
    </div>
  );
}
