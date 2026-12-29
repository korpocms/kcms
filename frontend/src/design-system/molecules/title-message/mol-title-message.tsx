import type { ReactElement, ReactNode } from "react";
import { AtomBadge } from "../../atoms/badge/atom-badge.tsx";
import type { BadgeToneRole } from "../../atoms/badge/roles/badge-tone-role.ts";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import type { TextElementRole } from "../../atoms/text/roles/text-element-role.ts";
import {
  centered,
  header,
  titleLine,
  titleMessage,
} from "./mol-title-message.css.ts";

/**
 * A title with a message below it, such as the explanation of an empty
 * list. The title is a second-level heading unless titleElement says
 * otherwise, so it fits the heading outline of the page around it.
 * badges, such as a status, show next to the title. action, such as a
 * button to decide on the shown record, sits at the end of the title and
 * message, and wraps below them on narrow widths. isTitleStruck crosses
 * the title out, such as for something called off. isCentered centers
 * title and message, such as in an empty state.
 */
export function MolTitleMessage(props: {
  title: string;
  message: string;
  titleElement?: TextElementRole;
  isTitleStruck?: boolean;
  isCentered?: boolean;
  badges?: readonly { readonly label: string; readonly tone: BadgeToneRole }[];
  action?: ReactNode;
}): ReactElement {
  return (
    <div className={`${header} ${props.isCentered === true ? centered : ""}`}>
      <div className={titleMessage}>
        <div className={titleLine}>
          <AtomText
            text={props.title}
            font="title"
            element={props.titleElement ?? "h2"}
            isStruck={props.isTitleStruck}
          />
          {props.badges?.map((badge) => (
            <AtomBadge
              key={badge.label}
              label={badge.label}
              tone={badge.tone}
            />
          ))}
        </div>
        <AtomText text={props.message} font="body" color="muted" element="p" />
      </div>
      {props.action}
    </div>
  );
}
