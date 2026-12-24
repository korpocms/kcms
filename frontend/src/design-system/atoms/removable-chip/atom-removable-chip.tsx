import type { ReactElement } from "react";
import { Button, ButtonContext } from "react-aria-components";
import { glyphSvgProps } from "../../icons/glyph-svg.ts";
import { glyphs } from "../../icons/glyphs.ts";
import {
  chip,
  removeButton,
  removeGlyph,
  text,
} from "./atom-removable-chip.css.ts";

/**
 * A short value that applies until it is removed, such as the folder a
 * search is limited to, with a small button that removes it. removeLabel
 * names the button for assistive technology, such as "Ordner Protokolle
 * entfernen". A long label ends in an ellipsis.
 */
export function AtomRemovableChip(props: {
  label: string;
  removeLabel: string;
  onRemove: () => void;
}): ReactElement {
  return (
    <span className={chip}>
      <span className={text} title={props.label}>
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
