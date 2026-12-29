import type { ReactElement, ReactNode } from "react";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { fields, intro, page, section } from "./template-settings.css.ts";
import { stickyHeader } from "../feed/template-feed.css.ts";
import {
  OrgPageHeader,
  type PageHeaderProps,
} from "../../organisms/page-header/org-page-header.tsx";

/**
 * One section of a settings page: its title, a short description of what
 * it changes, and its fields.
 */
export type TemplateSettingsSection = {
  title: string;
  description: string;
  fields: ReactNode;
};

/**
 * A page of settings: a header, then the settings in sections. Each
 * section shows its title and description beside its fields on wide
 * screens and above them on narrow ones. Section titles are second-level
 * headings and must be unique on the page. notice, such as why saving
 * failed, stands between the header and the sections, and end, such
 * as an OrgDangerZone and the dialogs of the page, below them. With isHeaderSticky the header, and so Save,
 * stays in view while a long page scrolls.
 */
export function TemplateSettings(props: {
  header: PageHeaderProps;
  sections: readonly TemplateSettingsSection[];
  notice?: ReactNode;
  end?: ReactNode;
  isHeaderSticky?: boolean;
}): ReactElement {
  return (
    <div className={page}>
      {props.isHeaderSticky === true ? (
        <div className={stickyHeader}>
          <OrgPageHeader {...props.header} />
        </div>
      ) : (
        <OrgPageHeader {...props.header} />
      )}
      {props.notice}
      {props.sections.map((entry) => (
        <section key={entry.title} className={section}>
          <div className={intro}>
            <AtomText text={entry.title} font="label" element="h2" />
            <AtomText
              text={entry.description}
              font="body-small"
              color="muted"
              element="p"
            />
          </div>
          <div className={fields}>{entry.fields}</div>
        </section>
      ))}
      {props.end}
    </div>
  );
}
