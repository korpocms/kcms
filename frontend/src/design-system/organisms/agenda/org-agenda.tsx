import { Fragment, type ReactElement } from "react";
import { AtomBadge } from "../../atoms/badge/atom-badge.tsx";
import type { BadgeToneRole } from "../../atoms/badge/roles/badge-tone-role.ts";
import { AtomLink } from "../../atoms/link/atom-link.tsx";
import { openInPlace } from "../../atoms/link/open-in-place.ts";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import {
  agenda,
  badgedEntry,
  badgeList,
  date,
  details,
  empty,
  entry,
  marker,
  markerLine,
  mutedEntry,
  selectedEntry,
  plain,
} from "./org-agenda.css.ts";

/**
 * A dated entry of an agenda: its day with the weekday below it, a
 * title that links to its page, lines such as time and place, and
 * badges in a column at the end, or below the text where the agenda is
 * narrow. isStruck crosses the title
 * out, such as when it is called off; isMuted sets it back, such as when
 * it is past; isQuiet mutes its title, so it stays behind the entries
 * around it, such as a date elsewhere; isSelected marks the entry open beside the agenda, such as
 * in a record panel. The whole entry opens it. With onOpen, a plain click
 * opens the entry in place, such as in a panel, instead of following the
 * link.
 */
export type AgendaEntry = {
  readonly id: string;
  readonly weekday: string;
  readonly day: string;
  readonly title: string;
  readonly href: string;
  readonly lines: readonly string[];
  readonly badges?: readonly {
    readonly label: string;
    readonly tone: BadgeToneRole;
  }[];
  readonly isStruck?: boolean;
  readonly isMuted?: boolean;
  readonly isQuiet?: boolean;
  readonly isSelected?: boolean;
  readonly onOpen?: () => void;
};

/**
 * The dated entries of a period in order, such as a month of a program.
 * emptyText shows while there are none. With marker, a line with its
 * label, such as "Heute", stands before the entry at index, or after
 * the last one when index is the number of entries. The plain
 * appearance drops the frame, for an agenda inside another card.
 */
export function OrgAgenda(props: {
  label: string;
  entries: readonly AgendaEntry[];
  emptyText: string;
  marker?: { label: string; index: number };
  appearance?: "card" | "plain";
}): ReactElement {
  const frame = props.appearance === "plain" ? plain : "";
  const markerRow = (index: number) =>
    props.marker?.index === index ? (
      <li className={marker}>
        <div className={markerLine} aria-hidden={true} />
        <AtomText text={props.marker.label} font="eyebrow" color="primary" />
        <div className={markerLine} aria-hidden={true} />
      </li>
    ) : null;
  if (props.entries.length === 0 && props.marker === undefined) {
    return (
      <div className={`${empty} ${frame}`}>
        <AtomText text={props.emptyText} font="body" color="muted" />
      </div>
    );
  }
  return (
    <ul className={`${agenda} ${frame}`} aria-label={props.label}>
      {props.entries.map((item, index) => (
        <Fragment key={item.id}>
          {markerRow(index)}
          <li
            className={`${entry} ${hasBadges(item) ? badgedEntry : ""} ${item.isMuted === true ? mutedEntry : ""} ${item.isSelected === true ? selectedEntry : ""}`}
            onClickCapture={openInPlace(item.onOpen)}
          >
            <div className={date}>
              <AtomText text={item.day} font="title" color="inherit" />
              <AtomText
                text={item.weekday}
                font="eyebrow"
                color={item.isSelected === true ? "inherit" : "muted"}
              />
            </div>
            <div className={details}>
              <AtomLink
                label={item.title}
                href={item.href}
                appearance="card"
                isStruck={item.isStruck}
                isQuiet={item.isQuiet}
                isSelected={item.isSelected}
              />
              {item.lines.map((line) => (
                <AtomText
                  key={line}
                  text={line}
                  font="body-small"
                  color="muted"
                />
              ))}
            </div>
            {hasBadges(item) && (
              <div className={badgeList}>
                {item.badges?.map((badge) => (
                  <AtomBadge
                    key={badge.label}
                    label={badge.label}
                    tone={badge.tone}
                  />
                ))}
              </div>
            )}
          </li>
        </Fragment>
      ))}
      {markerRow(props.entries.length)}
    </ul>
  );
}

function hasBadges(item: AgendaEntry): boolean {
  return item.badges !== undefined && item.badges.length > 0;
}
