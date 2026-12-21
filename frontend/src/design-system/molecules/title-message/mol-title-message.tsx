import type { ReactElement } from "react";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import type { TextElementRole } from "../../atoms/text/roles/text-element-role.ts";
import { titleMessage } from "./mol-title-message.css.ts";

/**
 * A title with a message below it, such as the explanation of an empty
 * list. The title is a second-level heading unless titleElement says
 * otherwise, so it fits the heading outline of the page around it.
 */
export function MolTitleMessage(props: {
  title: string;
  message: string;
  titleElement?: TextElementRole;
}): ReactElement {
  return (
    <div className={titleMessage}>
      <AtomText
        text={props.title}
        font="title"
        element={props.titleElement ?? "h2"}
      />
      <AtomText text={props.message} font="body" color="muted" element="p" />
    </div>
  );
}
