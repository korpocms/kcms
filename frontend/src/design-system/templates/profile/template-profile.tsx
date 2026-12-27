import type { ReactElement, ReactNode } from "react";
import { useIsInPanel } from "../../atoms/panel/panel-context.ts";
import {
  aside,
  columns,
  main,
  page,
  pageWithAside,
  sections,
} from "./template-profile.css.ts";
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
 * heading; header.title still names the page. Inside a record panel,
 * whose title row names the record and holds its actions, the header is
 * left out and only person and the sections show. aside, such as the
 * facts of an event, stands to the right of the sections where the page
 * is wide enough, and above them where it is not; in a record panel it
 * stands above them.
 */
export function TemplateProfile(props: {
  header: PageHeaderProps;
  person?: ReactNode;
  sections: ReactNode;
  aside?: ReactNode;
}): ReactElement {
  const isInPanel = useIsInPanel();
  const body =
    props.aside === undefined ? (
      <div className={sections}>{props.sections}</div>
    ) : (
      // The aside comes first, so it also leads where the columns stack.
      <div className={columns}>
        <div className={aside}>{props.aside}</div>
        <div className={`${main} ${sections}`}>{props.sections}</div>
      </div>
    );
  return (
    <div
      className={`${page} ${props.aside === undefined ? "" : pageWithAside}`}
    >
      {isInPanel ? (
        props.person
      ) : (
        <OrgPageHeader {...props.header} person={props.person} />
      )}
      {body}
    </div>
  );
}
