import type { ReactElement } from "react";
import { Button, ButtonContext } from "react-aria-components";
import { glyphSvgProps } from "../../icons/glyph-svg.ts";
import { glyphs } from "../../icons/glyphs.ts";
import {
  chip,
  removeButton,
  removeGlyph,
  statusGlyph,
  text,
  unappliedChip,
  unappliedText,
} from "./atom-removable-chip.css.ts";

/**
 * A short value that applies until it is removed, such as the folder a
 * search is limited to, with a small button that removes it. removeLabel
 * names the button for assistive technology, such as "Ordner Protokolle
 * entfernen". A long label ends in an ellipsis. isUnapplied marks a
 * value that does not apply, such as a part of a search the list cannot
 * use: red, dashed, and crossed out, so it never reads as a filter;
 * removeLabel then says that it does not apply.
 */
export function AtomRemovableChip(props: {
  label: string;
  removeLabel: string;
  onRemove: () => void;
  isUnapplied?: boolean;
}): ReactElement {
  const isUnapplied = props.isUnapplied === true;
  return (
    <span className={isUnapplied ? unappliedChip : chip}>
      {isUnapplied && (
        <svg className={statusGlyph} {...glyphSvgProps(glyphs.alertCircle)} />
      )}
      <span className={isUnapplied ? unappliedText : text} title={props.label}>
        {props.label}
      </span>
      {/* A field around the chip, such as a search field, must not turn
          the button into its own, such as its clear button. */}
      <ButtonContext.Provider value={null}>
        <Button
          className={removeButton}
          aria-label={props.removeLabel}
          onPress={props.onRemove}
        >
          <svg className={removeGlyph} {...glyphSvgProps(glyphs.close)} />
        </Button>
      </ButtonContext.Provider>
    </span>
  );
}
