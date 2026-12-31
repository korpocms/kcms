import type { ReactElement, ReactNode } from "react";
import { row } from "./org-field-row.css.ts";

/**
 * Two fields side by side that are read as one, a long one and a short
 * one after it, such as a date and its time. They stay side by side on a
 * phone.
 */
export function OrgFieldRow(props: {
  long: ReactNode;
  short: ReactNode;
}): ReactElement {
  return (
    <div className={row}>
      {props.long}
      {props.short}
    </div>
  );
}
