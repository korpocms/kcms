import type { ReactElement } from "react";
import {
  AtomHighlightedText,
  type HighlightRange,
} from "../../atoms/highlighted-text/atom-highlighted-text.tsx";
import { AtomIcon } from "../../atoms/icon/atom-icon.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import type { IconGlyph } from "../../icons/icon-glyph.ts";
import {
  highlightedLabel,
  iconLabel,
  lines,
  tiles,
} from "./mol-icon-label.css.ts";
import type { IconLabelTileRole } from "./roles/icon-label-tile-role.ts";

/**
 * A label with an icon before it on one line, such as a name with an icon
 * for the kind of thing it names. With iconLabel the icon says what it shows to
 * assistive technology, such as "Ordner"; without, it is decoration.
 * highlights emphasise the parts of the label that matched a search, in
 * the guess look when isGuess says the match is only a guess, and detail
 * adds a muted second line under the label, such as where a
 * search result lies. tile sets the icon on a tinted square: accent for
 * what holds more, such as a folder, quiet for the rest, such as a file.
 */
export function MolIconLabel(props: {
  glyph: IconGlyph;
  label: string;
  iconLabel?: string;
  highlights?: readonly HighlightRange[];
  isGuess?: boolean;
  detail?: string;
  tile?: IconLabelTileRole;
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
  const icon = (
    <AtomIcon
      glyph={props.glyph}
      size="m"
      color={props.tile === undefined ? "muted" : "inherit"}
      label={props.iconLabel}
    />
  );
  return (
    <div className={iconLabel}>
      {props.tile === undefined ? (
        icon
      ) : (
        <div className={tiles[props.tile]}>{icon}</div>
      )}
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
