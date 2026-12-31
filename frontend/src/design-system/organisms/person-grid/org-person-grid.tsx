import type { ReactElement } from "react";
import { AtomAvatar } from "../../atoms/avatar/atom-avatar.tsx";
import { AtomBadge } from "../../atoms/badge/atom-badge.tsx";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import type { ButtonState } from "../../atoms/button/state/button-state.ts";
import { AtomDisclosure } from "../../atoms/disclosure/atom-disclosure.tsx";
import {
  AtomHighlightedText,
  type HighlightRange,
} from "../../atoms/highlighted-text/atom-highlighted-text.tsx";
import { AtomIcon } from "../../atoms/icon/atom-icon.tsx";
import type { BadgeToneRole } from "../../atoms/badge/roles/badge-tone-role.ts";
import { AtomLink } from "../../atoms/link/atom-link.tsx";
import { AtomSkeleton } from "../../atoms/skeleton/atom-skeleton.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { AtomTooltip } from "../../atoms/tooltip/atom-tooltip.tsx";
import type { IconGlyph } from "../../icons/icon-glyph.ts";
import {
  badges,
  card,
  cards,
  cardText,
  dividedList,
  dividedRow,
  dividedText,
  grid,
  group,
  highlight,
  highlightedNickname,
  listRow,
  picture,
  pictureCorner,
  plainList,
  row,
  rowAction,
  rows,
  rowText,
  selected,
} from "./org-person-grid.css.ts";

/**
 * One person of a grid: a picture, or the initials without one, the name
 * linking to the person's page from anywhere on the card or row, an
 * optional nickname, an optional muted detail below, highlights such as
 * a coming birthday, badges, such as a Charge or a date the person left,
 * and an optional pictureBadge,
 * which a card shows filled on its picture's bottom start corner and a
 * row beside the name, such as "Du" for the signed-in member. match emphasises the parts of
 * the name and nickname that matched a search, in the guess look when
 * the match is only a guess, such as a name spelled or sounding alike.
 * Without href, such as for a viewer who may not open the person's page,
 * the name is plain text. A row shows action, such as "Anna Berg
 * entfernen", as a glyph at its end.
 */
export type PersonGridPerson = {
  readonly id: string;
  readonly name: string;
  readonly href?: string;
  readonly nickname?: string;
  readonly detail?: string;
  readonly pictureUrl?: string;
  readonly highlights?: readonly PersonGridHighlight[];
  readonly badges?: readonly {
    readonly label: string;
    readonly tone: BadgeToneRole;
  }[];
  readonly pictureBadge?: PersonGridBadge;
  readonly match?: PersonGridMatch;
  readonly action?: PersonGridAction;
};

/** An action on one person; the label, which names both, is its hint. */
export type PersonGridAction = {
  readonly label: string;
  readonly glyph: IconGlyph;
  readonly onPress: () => void;
  readonly state?: ButtonState;
};

/** A badge on a person's picture, such as "Du" with a person glyph. */
export type PersonGridBadge = {
  readonly label: string;
  readonly glyph: IconGlyph;
  readonly tone: BadgeToneRole;
};

/**
 * The parts of a person's name and nickname that matched a search, as
 * [start, end) ranges in UTF-16 code units, and whether the match is
 * only a guess.
 */
export type PersonGridMatch = {
  readonly name: readonly HighlightRange[];
  readonly nickname: readonly HighlightRange[];
  readonly isGuess: boolean;
};

/**
 * A fact worth seeing at a glance on a person's card: a glyph that
 * assistive technology announces as glyphLabel, such as Geburtstag, and
 * a short text, such as the day. A primary highlight colours its text
 * too.
 */
export type PersonGridHighlight = {
  readonly id: string;
  readonly glyph: IconGlyph;
  readonly glyphLabel: string;
  readonly tone: "primary" | "warning";
  readonly text: string;
};

/**
 * The people under one heading. Without a title, the group has none,
 * for a grid that is not grouped.
 */
export type PersonGridGroup = {
  readonly id: string;
  readonly title?: string;
  readonly people: readonly PersonGridPerson[];
};

/**
 * People as cards in as many columns as fit, in groups in the order
 * given, or emptyText when no group has anyone. With loadingLabel, placeholder cards stand in
 * for the people and read the label to assistive technology. Layout row
 * shows each person as a compact row, small picture beside the name, for
 * a few people inside a section; list shows the same rows without a
 * frame each, for a card that already frames them; divided separates the
 * rows by hairlines, for a flat section of a page; card is the default.
 * selectedId marks the person open beside the grid, such as in a record
 * panel.
 */
export function OrgPersonGrid(props: {
  label: string;
  groups: readonly PersonGridGroup[];
  emptyText: string;
  loadingLabel?: string;
  layout?: PersonGridLayout;
  selectedId?: string;
}): ReactElement {
  const layout = props.layout ?? "card";
  const shown = props.groups.filter((entry) => entry.people.length > 0);
  return (
    <div className={grid}>
      {props.loadingLabel !== undefined ? (
        <ul className={cards} aria-label={props.label} aria-busy="true">
          {placeholders.map((index) => (
            <li key={index} className={card}>
              <div className={cardText}>
                <AtomSkeleton
                  shape="line"
                  label={index === 0 ? props.loadingLabel : undefined}
                />
              </div>
            </li>
          ))}
        </ul>
      ) : shown.length === 0 ? (
        <AtomText text={props.emptyText} font="body" color="muted" />
      ) : (
        shown.map((entry) => (
          <Group
            key={entry.id}
            group={entry}
            label={props.label}
            layout={layout}
            selectedId={props.selectedId}
          />
        ))
      )}
    </div>
  );
}

type PersonGridLayout = "card" | "row" | "list" | "divided";

function Group(props: {
  group: PersonGridGroup;
  label: string;
  layout: PersonGridLayout;
  selectedId: string | undefined;
}): ReactElement {
  const title = props.group.title;
  const selectedClass = (id: string): string =>
    id === props.selectedId ? selected : "";
  const list = (
    <ul className={listClasses[props.layout]} aria-label={title ?? props.label}>
      {props.group.people.map((person) =>
        props.layout !== "card" ? (
          <li
            key={person.id}
            className={`${rowClasses[props.layout]} ${selectedClass(person.id)}`}
          >
            <AtomAvatar
              name={person.name}
              pictureUrl={person.pictureUrl}
              size="s"
            />
            <div
              className={`${rowText} ${props.layout === "divided" ? dividedText : ""}`}
            >
              <Details
                person={person}
                isSelected={person.id === props.selectedId}
              />
              {person.pictureBadge !== undefined && (
                <PictureBadge badge={person.pictureBadge} />
              )}
            </div>
            {person.action !== undefined && (
              <div className={rowAction}>
                <AtomTooltip text={person.action.label}>
                  <AtomButton
                    label={person.action.label}
                    glyph={person.action.glyph}
                    appearance="quiet"
                    state={person.action.state}
                    onPress={person.action.onPress}
                  />
                </AtomTooltip>
              </div>
            )}
          </li>
        ) : (
          <li key={person.id} className={`${card} ${selectedClass(person.id)}`}>
            <div className={picture}>
              <AtomAvatar
                name={person.name}
                pictureUrl={person.pictureUrl}
                size="fill"
              />
              {person.pictureBadge !== undefined && (
                <div className={pictureCorner}>
                  <PictureBadge badge={person.pictureBadge} />
                </div>
              )}
            </div>
            <div className={cardText}>
              <Details
                person={person}
                isSelected={person.id === props.selectedId}
              />
            </div>
          </li>
        ),
      )}
    </ul>
  );
  // A titled group folds away under its heading, such as to skip a long
  // status while scrolling.
  return title === undefined ? (
    <div className={group}>{list}</div>
  ) : (
    <AtomDisclosure
      appearance="section"
      label={`${title} (${props.group.people.length})`}
      defaultExpanded
    >
      {list}
    </AtomDisclosure>
  );
}

function Details(props: {
  person: PersonGridPerson;
  isSelected: boolean;
}): ReactElement {
  const person = props.person;
  const match = person.match;
  const look = match?.isGuess === true ? "guess" : "match";
  return (
    <>
      {person.href === undefined ? (
        <AtomText text={person.name} font="label" />
      ) : (
        <AtomLink
          label={
            match === undefined ? (
              person.name
            ) : (
              <AtomHighlightedText
                text={person.name}
                highlights={match.name}
                look={look}
              />
            )
          }
          // The name as one text, as marks split it for assistive technology.
          accessibleLabel={match === undefined ? undefined : person.name}
          href={person.href}
          appearance="card"
          // Tells assistive technology which person the record panel shows.
          isSelected={props.isSelected}
        />
      )}
      {person.nickname !== undefined &&
        (match === undefined ? (
          <AtomText text={person.nickname} font="body" color="muted" />
        ) : (
          <div className={highlightedNickname}>
            <AtomHighlightedText
              text={person.nickname}
              highlights={match.nickname}
              look={look}
            />
          </div>
        ))}
      {person.detail !== undefined && (
        <AtomText text={person.detail} font="body-small" color="muted" />
      )}
      {(person.highlights ?? []).map((entry) => (
        <div key={entry.id} className={highlight}>
          <AtomIcon
            glyph={entry.glyph}
            size="s"
            color={entry.tone}
            label={entry.glyphLabel}
          />
          <AtomText
            text={entry.text}
            font="label"
            color={entry.tone === "primary" ? "primary" : "default"}
          />
        </div>
      ))}
      {person.badges !== undefined && person.badges.length > 0 && (
        <div className={badges}>
          {person.badges.map((entry) => (
            <AtomBadge
              key={entry.label}
              label={entry.label}
              tone={entry.tone}
            />
          ))}
        </div>
      )}
    </>
  );
}

function PictureBadge(props: { badge: PersonGridBadge }): ReactElement {
  return (
    <AtomBadge
      label={props.badge.label}
      glyph={props.badge.glyph}
      tone={props.badge.tone}
      emphasis="strong"
    />
  );
}

const placeholders = [0, 1, 2, 3, 4, 5];

const listClasses: Record<PersonGridLayout, string> = {
  card: cards,
  row: rows,
  list: plainList,
  divided: dividedList,
};

const rowClasses: Record<Exclude<PersonGridLayout, "card">, string> = {
  row,
  list: listRow,
  divided: dividedRow,
};
