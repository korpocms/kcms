import type { ReactElement } from "react";
import {
  AtomHighlightedText,
  type HighlightRange,
} from "../../atoms/highlighted-text/atom-highlighted-text.tsx";
import { AtomCardButton } from "../../atoms/card-button/atom-card-button.tsx";
import { AtomIcon } from "../../atoms/icon/atom-icon.tsx";
import { AtomImage } from "../../atoms/image/atom-image.tsx";
import { AtomLink } from "../../atoms/link/atom-link.tsx";
import { AtomSkeleton } from "../../atoms/skeleton/atom-skeleton.tsx";
import { useSectionLevel } from "../../atoms/panel/panel-context.ts";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { glyphs } from "../../icons/glyphs.ts";
import type { IconGlyph } from "../../icons/icon-glyph.ts";
import {
  addCover,
  badge,
  band,
  bandCover,
  bandStripe,
  bandStripeMissing,
  card,
  cards,
  cover,
  emptyCover,
  group,
  groups,
  mosaic,
  stripeColour,
  stripeUnits,
  text,
  tile,
  tilePlaces,
} from "./org-cover-grid.css.ts";

/**
 * One stripe of a colour band, top to bottom: its height in units relative
 * to the other stripes, and its colour, or null when the colour is not
 * known and the stripe is drawn hatched.
 */
export type CoverBandSegment = {
  readonly units: number;
  readonly colour: string | null;
};

/**
 * One card of a cover grid: the cover that stands for a collection, its
 * title linking to it from anywhere on the card, and muted details below,
 * such as a date. The cover is either one to three pictures, the first
 * large and the others small beside it, or, for what has no pictures, a
 * colour band whose label names its colours. badge sits on the cover, such
 * as the count "48 Fotos" with a glyph. highlights are the parts of the
 * title that matched a search.
 */
export type CoverGridCard = {
  readonly id: string;
  readonly title: string;
  readonly highlights?: readonly HighlightRange[];
  readonly href: string;
  readonly cover:
    | { readonly kind: "pictures"; readonly urls: readonly string[] }
    | {
        readonly kind: "band";
        readonly segments: readonly CoverBandSegment[];
        readonly label: string;
      };
  readonly badge?: { readonly label: string; readonly glyph: IconGlyph };
  readonly details: readonly string[];
};

/**
 * A card in the shape of the others that adds to a collection that is
 * still empty, such as photos to an event: a plus with addLabel where
 * the picture would be, the title and details below, and onPress on the
 * whole card.
 */
export type CoverGridAddCard = {
  readonly id: string;
  readonly title: string;
  readonly highlights?: readonly HighlightRange[];
  readonly addLabel: string;
  readonly onPress: () => void;
  readonly details: readonly string[];
};

/**
 * The cards under one heading, with the count of those that are not add
 * cards, such as the albums of a semester. Without a title, the cards
 * stand on their own.
 */
export type CoverGridGroup = {
  readonly id: string;
  readonly title?: string;
  readonly cards: readonly (CoverGridCard | CoverGridAddCard)[];
  /**
   * Says that the group has no cards, such as a semester without events,
   * in a frame of a cover's size.
   */
  readonly emptyText?: string;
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
  const level = useSectionLevel();
  const title = props.group.title;
  return (
    <div className={group}>
      {title !== undefined && (
        <AtomText
          text={`${title} (${props.group.cards.filter((entry) => !("onPress" in entry)).length})`}
          font="title"
          element={`h${level}` as const}
        />
      )}
      {props.group.cards.length === 0 ? (
        props.group.emptyText !== undefined && (
          <div className={cards}>
            <div className={`${cover} ${emptyCover}`}>
              <AtomText
                text={props.group.emptyText}
                font="body"
                color="muted"
                element="p"
              />
            </div>
          </div>
        )
      ) : (
        <ul className={cards} aria-label={title ?? props.label}>
          {props.group.cards.map((entry) => (
            <li key={entry.id} className={card}>
              {"onPress" in entry ? (
                <AddCard entry={entry} />
              ) : (
                <LinkCard entry={entry} />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function LinkCard(props: { entry: CoverGridCard }): ReactElement {
  const entry = props.entry;
  return (
    <>
      <div
        className={`${cover} ${entry.cover.kind === "pictures" ? mosaic : bandCover}`}
      >
        {entry.cover.kind === "pictures" ? (
          entry.cover.urls.slice(0, 3).map((url, index, shown) => (
            <div
              key={url}
              className={`${tile} ${tilePlaces[placeOf(index, shown.length)]}`}
            >
              <AtomImage src={url} alt="" />
            </div>
          ))
        ) : (
          <Band segments={entry.cover.segments} label={entry.cover.label} />
        )}
        {entry.badge !== undefined && (
          <div className={badge}>
            <AtomIcon glyph={entry.badge.glyph} size="s" color="inherit" />
            <AtomText
              text={entry.badge.label}
              font="body-small"
              color="inherit"
            />
          </div>
        )}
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
        <Details details={entry.details} />
      </div>
    </>
  );
}

/**
 * The stripes of a colour band stacked top to bottom, each as high as its
 * share of the units. A stand-in until the colour band atom draws it.
 */
function Band(props: {
  segments: readonly CoverBandSegment[];
  label: string;
}): ReactElement {
  return (
    <div className={band} role="img" aria-label={props.label}>
      {props.segments.map((segment, index) => (
        <div
          // biome-ignore lint/suspicious/noArrayIndexKey: stripes have no identity besides their place.
          key={index}
          className={
            segment.colour === null
              ? `${bandStripe} ${bandStripeMissing}`
              : bandStripe
          }
          ref={(element) => {
            element?.style.setProperty(
              propertyOf(stripeUnits),
              String(segment.units),
            );
            if (segment.colour === null) {
              element?.style.removeProperty(propertyOf(stripeColour));
            } else {
              element?.style.setProperty(
                propertyOf(stripeColour),
                segment.colour,
              );
            }
          }}
        />
      ))}
    </div>
  );
}

/** The custom property behind a vanilla-extract variable. */
function propertyOf(variable: string): string {
  return variable.replace(/^var\((--[^,)]+).*$/, "$1");
}

function placeOf(
  index: number,
  count: number,
): "whole" | "lead" | "tall" | "small" {
  if (index === 0) {
    return count === 1 ? "whole" : "lead";
  }
  return count === 2 ? "tall" : "small";
}

function AddCard(props: { entry: CoverGridAddCard }): ReactElement {
  const entry = props.entry;
  return (
    <>
      <div className={`${cover} ${addCover}`}>
        <AtomIcon glyph={glyphs.plus} size="l" />
        <AtomText text={entry.addLabel} font="body-small" />
      </div>
      <div className={text}>
        <AtomCardButton
          label={
            <AtomHighlightedText
              text={entry.title}
              highlights={entry.highlights ?? []}
            />
          }
          accessibleLabel={`${entry.title}: ${entry.addLabel}`}
          onPress={entry.onPress}
        />
        <Details details={entry.details} />
      </div>
    </>
  );
}

function Details(props: { details: readonly string[] }): ReactElement {
  return (
    <>
      {props.details.map((detail) => (
        <AtomText key={detail} text={detail} font="body-small" color="muted" />
      ))}
    </>
  );
}
