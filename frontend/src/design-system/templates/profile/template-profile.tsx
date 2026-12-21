import type { ReactElement, ReactNode } from "react";
import { page, sections } from "./template-profile.css.ts";

/**
 * A page about one person: a header with the name and the action that
 * switches to editing, then the sections about them, one below the other,
 * each placed by the feature it belongs to.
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
