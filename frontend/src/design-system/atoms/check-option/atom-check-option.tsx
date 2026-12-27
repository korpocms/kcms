import type { ReactElement } from "react";
import { Radio } from "react-aria-components";
import { glyphSvgProps } from "../../icons/glyph-svg.ts";
import { glyphs } from "../../icons/glyphs.ts";
import { mark, option } from "./atom-check-option.css.ts";

/**
 * One choice of a menu-like list, such as a field to sort by: its label,
 * and a tick at the end while it is chosen. It must be placed in a radio
 * group, which controls the choice; value names it within the group.
 */
export function AtomCheckOption(props: {
  label: string;
  value: string;
}): ReactElement {
  return (
    <Radio className={option} value={props.value}>
      {({ isSelected }) => (
        <>
          {props.label}
          {isSelected && (
            <svg className={mark} {...glyphSvgProps(glyphs.check)} />
          )}
        </>
      )}
    </Radio>
  );
}
