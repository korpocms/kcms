import type { ReactElement, ReactNode } from "react";
import { page, sections } from "./template-profile.css.ts";

/**
 * A page about one person or one thing, such as a semester: a header
 * with the name, then the sections about it, one below the other, each
 * placed by the feature it belongs to with its own edit button.
 */
export function TemplateProfile(props: {
  header: ReactNode;
  sections: ReactNode;
}): ReactElement {
  return (
    <div className={page}>
      {props.header}
      <div className={sections}>{props.sections}</div>
    </div>
  );
}
