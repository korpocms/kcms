import type { ReactElement } from "react";
import { ToggleButton, ToggleButtonGroup } from "react-aria-components";
import { glyphSvgProps } from "../../icons/glyph-svg.ts";
import type { IconGlyph } from "../../icons/icon-glyph.ts";
import { group, icon, option } from "./atom-toggle-group.css.ts";

/**
 * An option of a toggle group: its glyph, and the label that names it
 * for assistive technology. The id must be unique within the group.
 */
export type ToggleGroupOption = {
  readonly id: string;
  readonly label: string;
  readonly glyph: IconGlyph;
};

/**
 * A row of glyph buttons of which exactly one is chosen, such as the
 * views of a page. The label names the group for assistive technology;
 * choosing an option calls onChange with its id.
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
      {props.options.map((choice) => (
        <ToggleButton
          key={choice.id}
          id={choice.id}
          className={option}
          aria-label={choice.label}
        >
          <svg className={icon} {...glyphSvgProps(choice.glyph)} />
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}
