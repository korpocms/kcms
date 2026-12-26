import type { ReactElement } from "react";
import { ToggleButton, ToggleButtonGroup } from "react-aria-components";
import { glyphSvgProps } from "../../icons/glyph-svg.ts";
import type { IconGlyph } from "../../icons/icon-glyph.ts";
import { group, icon, option, glyphOnly } from "./atom-toggle-group.css.ts";

/**
 * An option of a toggle group. The id must be unique within the group.
 * Without glyph it shows its label. With glyph it shows only the glyph,
 * and the label names it for assistive technology; with showLabel too,
 * it shows the glyph and the label.
 */
export type ToggleGroupOption = {
  readonly id: string;
  readonly label: string;
  readonly glyph?: IconGlyph;
  readonly showLabel?: boolean;
};

/**
 * A row of segments of which exactly one is chosen, such as the views of
 * a page. It is as high as a button, so it lines up with buttons beside
 * it. The label names the group for assistive technology; choosing an
 * option calls onChange with its id.
 */
export function AtomToggleGroup(props: {
  label: string;
  options: readonly ToggleGroupOption[];
  selectedId: string;
  onChange: (id: string) => void;
}): ReactElement {
  return (
    <ToggleButtonGroup
      className={group}
      aria-label={props.label}
      selectionMode="single"
      disallowEmptySelection={true}
      selectedKeys={[props.selectedId]}
      onSelectionChange={(keys) => {
        const [id] = Array.from(keys);
        if (id !== undefined) {
          props.onChange(String(id));
        }
      }}
    >
      {props.options.map((choice) => {
        const labelShown =
          choice.glyph === undefined || choice.showLabel === true;
        return (
          <ToggleButton
            key={choice.id}
            id={choice.id}
            className={labelShown ? option : `${option} ${glyphOnly}`}
            aria-label={labelShown ? undefined : choice.label}
          >
            {choice.glyph !== undefined && (
              <svg className={icon} {...glyphSvgProps(choice.glyph)} />
            )}
            {labelShown && choice.label}
          </ToggleButton>
        );
      })}
    </ToggleButtonGroup>
  );
}
