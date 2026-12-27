import type { ReactElement, ReactNode } from "react";
import { page, sections } from "./template-profile.css.ts";
import {
  OrgPageHeader,
  type PageHeaderProps,
} from "../../organisms/page-header/org-page-header.tsx";

/**
 * A page about one person or one thing, such as a semester or an event:
 * a header with the name, then the sections about it, one below the
 * other, each placed by the feature it belongs to with its own edit
 * button. person, such as an OrgProfileHeader, takes the place of the
 * header's title row on the page of a person and is its first-level
 * heading; header.title still names the page.
 */
export function TemplateProfile(props: {
  header: PageHeaderProps;
  person?: ReactNode;
  sections: ReactNode;
}): ReactElement {
  return (
    <div className={page}>
      <OrgPageHeader {...props.header} person={props.person} />
      <div className={sections}>{props.sections}</div>
    </div>
  );
}
