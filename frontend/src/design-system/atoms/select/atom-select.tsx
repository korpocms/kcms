import type { ReactElement } from "react";
import { field, labelText, select } from "./atom-select.css.ts";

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
    </label>
  );
}
