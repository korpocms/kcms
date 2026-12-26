import type { ReactElement } from "react";
import {
  AtomHighlightedText,
  type HighlightRange,
} from "../../atoms/highlighted-text/atom-highlighted-text.tsx";
import { AtomImage } from "../../atoms/image/atom-image.tsx";
import { AtomLink } from "../../atoms/link/atom-link.tsx";
import { AtomSkeleton } from "../../atoms/skeleton/atom-skeleton.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import {
  card,
  cards,
  cover,
  group,
  groups,
  text,
} from "./org-cover-grid.css.ts";

/**
 * One card of a cover grid: the picture that stands for a collection, its
 * title linking to it from anywhere on the card, and muted details below,
 * such as a date and a count. highlights are the parts of the title that
 * matched a search.
 */
export type CoverGridCard = {
  readonly id: string;
  readonly title: string;
  readonly highlights?: readonly HighlightRange[];
  readonly href: string;
  readonly coverUrl: string;
  readonly details: readonly string[];
};

/**
 * The cards under one heading, with their count, such as the albums of a
 * semester. Without a title, the cards stand on their own.
 */
export type CoverGridGroup = {
  readonly id: string;
  readonly title?: string;
  readonly cards: readonly CoverGridCard[];
};

const placeholders = [0, 1, 2, 3] as const;

/**
 * Collections as cards with a picture each, in as many columns as fit,
 * in the order given, such as the albums of events, in groups under
 * their headings. With loadingLabel, placeholder cards stand in for them
 * and read the label to assistive technology. The pictures are
 * decoration: the title names each card.
 */
export function OrgCoverGrid(props: {
  label: string;
  groups: readonly CoverGridGroup[];
  loadingLabel?: string;
}): ReactElement {
  return props.loadingLabel !== undefined ? (
    <ul className={cards} aria-label={props.label} aria-busy="true">
      {placeholders.map((index) => (
        <li key={index} className={card}>
          <div className={cover}>
            <AtomSkeleton
              shape="block"
              label={index === 0 ? props.loadingLabel : undefined}
            />
          </div>
          <div className={text}>
            <AtomSkeleton shape="line" />
          </div>
        </li>
      ))}
    </ul>
  ) : (
    <div className={groups}>
      {props.groups.map((entry) => (
        <Group key={entry.id} group={entry} label={props.label} />
      ))}
    </div>
  );
}

function Group(props: { group: CoverGridGroup; label: string }): ReactElement {
  const title = props.group.title;
  return (
    <div className={group}>
      {title !== undefined && (
        <AtomText
          text={`${title} (${props.group.cards.length})`}
          font="title"
          element="h2"
        />
      )}
      <ul className={cards} aria-label={title ?? props.label}>
        {props.group.cards.map((entry) => (
          <li key={entry.id} className={card}>
            <div className={cover}>
              <AtomImage src={entry.coverUrl} alt="" />
            </div>
            <div className={text}>
              <AtomLink
                label={
                  <AtomHighlightedText
                    text={entry.title}
                    highlights={entry.highlights ?? []}
                  />
                }
                href={entry.href}
                appearance="card"
              />
              {entry.details.map((detail) => (
                <AtomText
                  key={detail}
                  text={detail}
                  font="body-small"
                  color="muted"
                />
              ))}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
