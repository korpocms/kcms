import { type ReactElement, useId } from "react";
import { AtomBadge } from "../../atoms/badge/atom-badge.tsx";
import type { BadgeToneRole } from "../../atoms/badge/roles/badge-tone-role.ts";
import { AtomLink } from "../../atoms/link/atom-link.tsx";
import { useSectionLevel } from "../../atoms/panel/panel-context.ts";
import { AtomSkeleton } from "../../atoms/skeleton/atom-skeleton.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import {
  body,
  date,
  empty,
  end,
  entry,
  header,
  list,
  placeholder,
  section,
  title,
} from "./org-date-section.css.ts";

/**
 * One dated entry of a date section: its day already written, such as
 * "15.05.2027", its title, which links to its page, badges, and a short
 * note at the end, such as how many take part. isStruck crosses the
 * title out, such as when it is called off; isMuted sets the day back,
 * such as when it is past.
 */
export type DateSectionEntry = {
  readonly id: string;
  readonly date: string;
  readonly title: string;
  readonly href: string;
  readonly note: string;
  readonly badges?: readonly {
    readonly label: string;
    readonly tone: BadgeToneRole;
  }[];
  readonly isStruck?: boolean;
  readonly isMuted?: boolean;
};

/**
 * A titled record of dated entries in the order given, one line each,
 * such as every visit to a place over the years. For a program whose
 * entries say more than a line, use an agenda. Without entries it shows
 * the empty text. With loadingLabel, placeholder lines stand in for the
 * entries and read the label, such as "Lädt …", to assistive technology.
 */
export function OrgDateSection(props: {
  title: string;
  entries: readonly DateSectionEntry[];
  emptyText: string;
  loadingLabel?: string;
}): ReactElement {
  const level = useSectionLevel();
  const titleId = useId();
  return (
    <section className={section}>
      <div className={header}>
        <div id={titleId}>
          <AtomText
            text={props.title}
            font="label"
            element={`h${level}` as const}
          />
        </div>
      </div>
      {content(props, titleId)}
    </section>
  );
}

function content(
  props: Parameters<typeof OrgDateSection>[0],
  titleId: string,
): ReactElement {
  if (props.loadingLabel !== undefined) {
    return (
      <ul className={list} aria-labelledby={titleId} aria-busy="true">
        {placeholderRows.map((row) => (
          <li key={row} className={entry}>
            <div className={placeholder}>
              <AtomSkeleton
                shape="line"
                label={row === 0 ? props.loadingLabel : undefined}
              />
            </div>
          </li>
        ))}
      </ul>
    );
  }
  if (props.entries.length === 0) {
    return (
      <div className={empty}>
        <AtomText text={props.emptyText} font="body" color="muted" />
      </div>
    );
  }
  return (
    <ul className={list} aria-labelledby={titleId}>
      {props.entries.map((item) => (
        <li key={item.id} className={entry}>
          <div className={date}>
            <AtomText
              text={item.date}
              font="body"
              color={item.isMuted === true ? "muted" : "default"}
            />
          </div>
          <div className={body}>
            <div className={title}>
              <AtomLink
                label={item.title}
                href={item.href}
                appearance="card"
                isStruck={item.isStruck}
              />
            </div>
            <div className={end}>
              {item.badges?.map((badge) => (
                <AtomBadge
                  key={badge.label}
                  label={badge.label}
                  tone={badge.tone}
                />
              ))}
              <AtomText text={item.note} font="body-small" color="muted" />
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

const placeholderRows = [0, 1, 2];
