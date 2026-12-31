import type { ReactElement, ReactNode } from "react";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import {
  AtomColourBand,
  type BandSegment,
} from "../../atoms/colour-band/atom-colour-band.tsx";
import { AtomIcon } from "../../atoms/icon/atom-icon.tsx";
import { AtomLink } from "../../atoms/link/atom-link.tsx";
import { useSectionLevel } from "../../atoms/panel/panel-context.ts";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import type { IconGlyph } from "../../icons/icon-glyph.ts";
import {
  content,
  description,
  header,
  linkList,
  mark,
  marked,
  recordRow,
  row,
  rowList,
  section,
  term,
  value,
  valueLinks,
} from "./org-data-section.css.ts";

/**
 * One labelled value of a data section: a text, or links stacked below
 * each other, such as an e-mail address that opens a new message or the
 * pages of related records, or one record with its mark.
 */
export type DataSectionRow = {
  readonly label: string;
  readonly value: string | readonly DataSectionLink[] | DataSectionRecord;
};

/**
 * A record with its mark before its name: the colour band of something
 * with colours, whose label names them, or the glyph of its kind. While
 * the mark is pending its place stays empty, so the name does not move
 * once it arrives. With href, the name links to the record's page.
 */
export type DataSectionRecord = {
  readonly name: string;
  readonly href?: string;
  readonly mark:
    | {
        readonly kind: "band";
        readonly segments: readonly BandSegment[];
        readonly label: string;
      }
    | { readonly kind: "glyph"; readonly glyph: IconGlyph }
    | { readonly kind: "pending" };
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
 * A titled card that shows values read-only, as label and value, a value
 * also as links, with
 * links below them and optional further content, such as a grid of
 * people, at the end. With action, a quiet button at the end of the title
 * row starts editing, for example in a popup. description, muted below the
 * title row, says something about the section, such as why it is closed.
 */
export function OrgDataSection(props: {
  title: string;
  description?: string;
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
      {props.description !== undefined && (
        <div className={description}>
          <AtomText
            text={props.description}
            font="body"
            color="muted"
            element="p"
          />
        </div>
      )}
      {props.rows.length > 0 && (
        <dl className={rowList}>
          {props.rows.map((entry) => (
            <div
              key={entry.label}
              className={isRecord(entry.value) ? recordRow : row}
            >
              <dt className={term}>
                <AtomText text={entry.label} font="body" color="muted" />
              </dt>
              <dd className={value}>{rowValue(entry.value)}</dd>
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

function isRecord(entry: DataSectionRow["value"]): entry is DataSectionRecord {
  return typeof entry !== "string" && "mark" in entry;
}

function rowValue(entry: DataSectionRow["value"]): ReactNode {
  if (typeof entry === "string") {
    return <AtomText text={entry} font="body" />;
  }
  if (isRecord(entry)) {
    return (
      <div className={marked}>
        {recordMark(entry.mark)}
        {entry.href === undefined ? (
          <AtomText text={entry.name} font="body" />
        ) : (
          <AtomLink label={entry.name} href={entry.href} />
        )}
      </div>
    );
  }
  return (
    <ul className={valueLinks}>
      {entry.map((link) => (
        <li key={link.href}>
          <AtomLink
            label={link.label}
            href={link.href}
            opensInNewTab={link.opensInNewTab}
          />
        </li>
      ))}
    </ul>
  );
}

/**
 * The mark of a record in its place before the name, which every mark
 * takes up alike, so the names of several records line up. For the
 * sections that show records.
 */
export function recordMark(entry: DataSectionRecord["mark"]): ReactElement {
  return <div className={mark}>{markContent(entry)}</div>;
}

function markContent(entry: DataSectionRecord["mark"]): ReactNode {
  switch (entry.kind) {
    case "band":
      return (
        <AtomColourBand
          segments={entry.segments}
          label={entry.label}
          size="m"
        />
      );
    case "glyph":
      return <AtomIcon glyph={entry.glyph} color="muted" />;
    case "pending":
      return null;
  }
}
