import type { ReactElement } from "react";
import { Button, CheckboxButton, CheckboxField } from "react-aria-components";
import { glyphSvgProps } from "../../icons/glyph-svg.ts";
import { glyphs } from "../../icons/glyphs.ts";
import { box, checkbox, line, mark } from "../checkbox/atom-checkbox.css.ts";
import { only, option } from "./atom-filter-option.css.ts";

/**
 * One option of a filter's checkbox group: a checkbox with its label
 * and, with onOnly, a button at the end of the row that keeps only this
 * option. The button, labelled only, shows while the row is hovered or
 * holds the focus, and always without hover, as on touch screens. It
 * must be placed in a checkbox group; value names the option there.
 */
export function AtomFilterOption(props: {
  label: string;
  value: string;
  only: string;
  onOnly?: () => void;
}): ReactElement {
  return (
    <div className={option}>
      <CheckboxField value={props.value}>
        <CheckboxButton className={checkbox}>
          {({ isSelected }) => (
            <>
              <span className={line}>
                <span className={box}>
                  {isSelected && (
                    <svg
                      className={mark}
                      {...glyphSvgProps(glyphs.check, "3")}
                    />
                  )}
                </span>
              </span>
              {props.label}
            </>
          )}
        </CheckboxButton>
      </CheckboxField>
      {props.onOnly !== undefined && (
        <Button
          className={only}
          aria-label={`${props.only} ${props.label}`}
          onPress={props.onOnly}
        >
          {props.only}
        </Button>
      )}
    </div>
  );
}
