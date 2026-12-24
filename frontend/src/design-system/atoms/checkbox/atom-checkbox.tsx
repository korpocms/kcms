import type { ReactElement } from "react";
import { CheckboxButton } from "react-aria-components";
import { glyphSvgProps } from "../../icons/glyph-svg.ts";
import { glyphs } from "../../icons/glyphs.ts";
import {
  box,
  checkbox,
  hiddenLabel,
  line,
  mark,
  touchArea,
} from "./atom-checkbox.css.ts";

/**
 * A checkbox with its label beside it. It must be placed in a checkbox
 * field, which controls selection, indeterminacy, validity, and
 * description; inside a checkbox group, the field's value names the
 * option. An indeterminate checkbox shows that only some of the options it
 * stands for are selected. With isLabelHidden only assistive technology
 * reads the label, such as for a checkbox on a picture that shows what
 * it selects; the box then takes a larger area around it, as large as a
 * finger needs on a touch screen.
 */
export function AtomCheckbox(props: {
  label: string;
  isLabelHidden?: boolean;
}): ReactElement {
  return (
    <CheckboxButton
      className={`${checkbox} ${props.isLabelHidden === true ? touchArea : ""}`}
    >
      {({ isSelected, isIndeterminate }) => (
        <>
          <span className={line}>
            <span className={box}>
              {isIndeterminate ? (
                <Mark glyph="minus" />
              ) : (
                isSelected && <Mark glyph="check" />
              )}
            </span>
          </span>
          {props.isLabelHidden === true ? (
            <span className={hiddenLabel}>{props.label}</span>
          ) : (
            props.label
          )}
        </>
      )}
    </CheckboxButton>
  );
}

// A stroke heavier than the icons' keeps the mark legible at the small
// size of the box.
function Mark(props: { glyph: "check" | "minus" }): ReactElement {
  return <svg className={mark} {...glyphSvgProps(glyphs[props.glyph], "3")} />;
}
