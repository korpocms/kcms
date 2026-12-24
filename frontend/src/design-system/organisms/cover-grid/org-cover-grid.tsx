import type { ReactElement } from "react";
import { AtomImage } from "../../atoms/image/atom-image.tsx";
import { AtomLink } from "../../atoms/link/atom-link.tsx";
import { AtomSkeleton } from "../../atoms/skeleton/atom-skeleton.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { card, cards, cover, text } from "./org-cover-grid.css.ts";

/**
 * One card of a cover grid: the picture that stands for a collection, its
 * title linking to it from anywhere on the card, and muted details below,
 * such as a date and a count.
 */
export type CoverGridCard = {
  readonly id: string;
  readonly title: string;
  readonly href: string;
  readonly coverUrl: string;
  readonly details: readonly string[];
};

const placeholders = [0, 1, 2, 3] as const;

/**
 * Collections as cards with a picture each, in as many columns as fit,
 * in the order given, such as the albums of events. With loadingLabel,
 * placeholder cards stand in for them and read the label to assistive
 * technology. The pictures are decoration: the title names each card.
 */
export function OrgCoverGrid(props: {
  label: string;
  cards: readonly CoverGridCard[];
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
    <ul className={cards} aria-label={props.label}>
      {props.cards.map((entry) => (
        <li key={entry.id} className={card}>
          <div className={cover}>
            <AtomImage src={entry.coverUrl} alt="" />
          </div>
          <div className={text}>
            <AtomLink label={entry.title} href={entry.href} appearance="card" />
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
  );
}
