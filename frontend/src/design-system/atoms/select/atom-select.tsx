import type { ReactElement } from "react";
import { glyphSvgProps } from "../../icons/glyph-svg.ts";
import { glyphs } from "../../icons/glyphs.ts";
import {
  chevron,
  control,
  field,
  labelText,
  select,
} from "./atom-select.css.ts";

/**
 * One choice of a select: the value it stands for and the text it shows.
 */
export type SelectOption = {
  readonly value: string;
  readonly label: string;
};

/**
 * A labelled native drop-down to choose one of a few options.
 */
export function AtomSelect(props: {
  label: string;
  value: string;
  options: readonly SelectOption[];
  onChange: (value: string) => void;
}): ReactElement {
  return (
    <label className={field}>
      <span className={labelText}>{props.label}</span>
      <span className={control}>
        <select
          className={select}
          value={props.value}
          onChange={(event) => props.onChange(event.target.value)}
        >
          {props.options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <svg className={chevron} {...glyphSvgProps(glyphs.chevronDown)} />
      </span>
    </label>
  );
}
