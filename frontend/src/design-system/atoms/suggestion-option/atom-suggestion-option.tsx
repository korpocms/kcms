import type { ReactElement } from "react";
import { glyphSvgProps } from "../../icons/glyph-svg.ts";
import type { IconGlyph } from "../../icons/icon-glyph.ts";
import {
  active,
  detail as detailText,
  glyph as glyphStyle,
  glyphTile,
  label as labelText,
  option,
  text,
} from "./atom-suggestion-option.css.ts";

/**
 * A suggestion of a list that a search field controls as a combobox,
 * such as a filter to add: its label, an optional muted second line, and
 * a glyph in a tile before them, such as what kind of filter it is. A
 * press calls onPress. The option never takes the focus: the field keeps
 * it and names the active option, which is drawn set apart. Hovering
 * the option makes it the active one.
 */
export function AtomSuggestionOption(props: {
  id: string;
  label: string;
  detail?: string;
  glyph?: IconGlyph;
  isActive: boolean;
  onHover: () => void;
  onPress: () => void;
}): ReactElement {
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the search field's Enter presses the active option.
    <div
      id={props.id}
      role="option"
      aria-selected={props.isActive}
      tabIndex={-1}
      className={`${option} ${props.isActive ? active : ""}`}
      onPointerMove={props.isActive ? undefined : props.onHover}
      // Keeps the focus in the search field while the option is pressed.
      onPointerDown={(event) => event.preventDefault()}
      onClick={props.onPress}
    >
      {props.glyph !== undefined && (
        <span className={glyphTile}>
          <svg className={glyphStyle} {...glyphSvgProps(props.glyph)} />
        </span>
      )}
      <span className={text}>
        <span className={labelText}>{props.label}</span>
        {props.detail !== undefined && (
          <span className={detailText}>{props.detail}</span>
        )}
      </span>
    </div>
  );
}
