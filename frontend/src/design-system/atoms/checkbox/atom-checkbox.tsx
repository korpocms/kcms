import { createElement, type ReactElement } from "react";
import { Checkbox } from "react-aria-components";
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

function Mark(props: { glyph: "check" | "minus" }): ReactElement {
  return (
    // The glyphs are drawn on a 24 × 24 grid; a stroke heavier than the
    // icons' keeps the mark legible at the small size of the box.
    <svg
      className={mark}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      focusable="false"
      aria-hidden="true"
    >
      {glyphs[props.glyph].nodes.map(([element, attributes]) =>
        createElement(element, {
          key: JSON.stringify(attributes),
          ...attributes,
        }),
      )}
    </svg>
  );
}
