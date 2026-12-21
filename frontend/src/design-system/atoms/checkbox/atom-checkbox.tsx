import type { ReactElement } from "react";
import { Checkbox } from "react-aria-components";
import { glyphSvgProps } from "../../icons/glyph-svg.ts";
import { glyphs } from "../../icons/glyphs.ts";
import { box, checkbox, line, mark } from "./atom-checkbox.css.ts";

/**
 * A checkbox with its label beside it. On its own, isSelected and onChange
 * control it. Inside a checkbox group, value names the option and the group
 * controls selection, validity, and description. An indeterminate checkbox
 * shows that only some of the options it stands for are selected.
 */
export function AtomCheckbox(props: {
  label: string;
  isSelected?: boolean;
  onChange?: (isSelected: boolean) => void;
  value?: string;
  isIndeterminate?: boolean;
  isDisabled?: boolean;
  isInvalid?: boolean;
}): ReactElement {
  return (
    <Checkbox
      className={checkbox}
      isSelected={props.isSelected}
      onChange={props.onChange}
      value={props.value}
      isIndeterminate={props.isIndeterminate ?? false}
      isDisabled={props.isDisabled ?? false}
      isInvalid={props.isInvalid}
      validationBehavior="aria"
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
          {props.label}
        </>
      )}
    </Checkbox>
  );
}

// A stroke heavier than the icons' keeps the mark legible at the small
// size of the box.
function Mark(props: { glyph: "check" | "minus" }): ReactElement {
  return <svg className={mark} {...glyphSvgProps(glyphs[props.glyph], "3")} />;
}
