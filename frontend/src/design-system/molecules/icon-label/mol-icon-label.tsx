import type { ReactElement } from "react";
import {
  AtomHighlightedText,
  type HighlightRange,
} from "../../atoms/highlighted-text/atom-highlighted-text.tsx";
import { AtomIcon } from "../../atoms/icon/atom-icon.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import type { IconGlyph } from "../../icons/icon-glyph.ts";
import { highlightedLabel, iconLabel, lines } from "./mol-icon-label.css.ts";

/**
 * A label with an icon before it on one line, such as a name with an icon
 * for the kind of thing it names. With iconLabel the icon says what it shows to
 * assistive technology, such as "Ordner"; without, it is decoration.
 * highlights emphasise the parts of the label that matched a search, in
 * the guess look when isGuess says the match is only a guess, and detail
 * adds a muted second line under the label, such as where a
 * search result lies.
 */
export function MolIconLabel(props: {
  glyph: IconGlyph;
  label: string;
  iconLabel?: string;
  highlights?: readonly HighlightRange[];
  isGuess?: boolean;
  detail?: string;
}): ReactElement {
  const label =
    props.highlights === undefined ? (
      <AtomText text={props.label} font="body" />
    ) : (
      <div className={highlightedLabel}>
        <AtomHighlightedText
          text={props.label}
          highlights={props.highlights}
          look={props.isGuess === true ? "guess" : "match"}
        />
      </div>
    );
  return (
    <div className={iconLabel}>
      <AtomIcon
        glyph={props.glyph}
        size="m"
        color="muted"
        label={props.iconLabel}
      />
      {props.detail === undefined ? (
        label
      ) : (
        <div className={lines}>
          {label}
          <AtomText text={props.detail} font="body-small" color="muted" />
        </div>
      )}
    </div>
  );
}
