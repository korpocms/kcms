import type { ReactElement, ReactNode } from "react";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomLink } from "../../atoms/link/atom-link.tsx";
import { useSectionLevel } from "../../atoms/panel/panel-context.ts";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import {
  content,
  header,
  linkList,
  row,
  rowList,
  section,
  term,
  value,
} from "./org-data-section.css.ts";

/**
 * One labelled value of a data section.
 */
export type DataSectionRow = {
  readonly label: string;
  readonly value: string;
};

/**
 * One link of a data section, such as a page on another site.
 */
export type DataSectionLink = {
  readonly label: string;
  readonly href: string;
  /** Opens the page in a new tab, such as a preview of what is edited. */
  readonly opensInNewTab?: boolean;
};

/**
 * A titled card that shows values read-only, as label and value, with
 * links below them and optional further content, such as a grid of
 * people, at the end. With action, a quiet button at the end of the title
 * row starts editing, for example in a popup.
 */
export function OrgDataSection(props: {
  title: string;
  rows: readonly DataSectionRow[];
  links?: readonly DataSectionLink[];
  action?: { label: string; onPress: () => void };
  content?: ReactNode;
}): ReactElement {
  const level = useSectionLevel();
  const links = props.links ?? [];
  return (
    <section className={section}>
      <div className={header}>
        <AtomText
          text={props.title}
          font="label"
          element={`h${level}` as const}
        />
        {props.action !== undefined && (
          <AtomButton
            label={props.action.label}
            appearance="quiet"
            onPress={props.action.onPress}
          />
        )}
      </div>
      {props.rows.length > 0 && (
        <dl className={rowList}>
          {props.rows.map((entry) => (
            <div key={entry.label} className={row}>
              <dt className={term}>
                <AtomText text={entry.label} font="body" color="muted" />
              </dt>
              <dd className={value}>
                <AtomText text={entry.value} font="body" />
              </dd>
            </div>
          ))}
        </dl>
      )}
      {links.length > 0 && (
        <ul className={linkList}>
          {links.map((link) => (
            <li key={link.href}>
              <AtomLink
                label={link.label}
                href={link.href}
                opensInNewTab={link.opensInNewTab}
              />
            </li>
          ))}
        </ul>
      )}
      {props.content !== undefined && (
        <div className={content}>{props.content}</div>
      )}
    </section>
  );
}
