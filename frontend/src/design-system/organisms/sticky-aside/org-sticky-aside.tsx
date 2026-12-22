import type { ReactElement, ReactNode } from "react";
import { aside, layout, main, stack } from "./org-sticky-aside.css.ts";

/**
 * Content with an aside to its right, such as a card about what the
 * content belongs to, or several cards stacked. The aside stays in view while its content scrolls
 * past; the aside of the next such layout pushes it up. On a narrow
 * screen the aside comes first. heading, such as the name of a period,
 * spans both above them.
 */
export function OrgStickyAside(props: {
  content: ReactNode;
  aside: ReactNode;
  heading?: ReactNode;
}): ReactElement {
  const columns = (
    <div className={layout}>
      <div className={main}>{props.content}</div>
      <div className={aside}>{props.aside}</div>
    </div>
  );
  return props.heading === undefined ? (
    columns
  ) : (
    <div className={stack}>
      {props.heading}
      {columns}
    </div>
  );
}
