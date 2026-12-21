import type { ReactElement } from "react";
import { Radio } from "react-aria-components";
import {
  circle,
  description,
  dot,
  label,
  line,
  radio,
} from "./atom-radio.css.ts";

/**
 * One option of a radio group, with its label beside it and an optional
 * muted description below the label. It must be placed in a radio group,
 * which controls selection and validity; value names the option within
 * the group.
 */
export function AtomRadio(props: {
  label: string;
  description?: string;
  value: string;
  isDisabled?: boolean;
}): ReactElement {
  return (
    <Radio
      className={radio}
      value={props.value}
      isDisabled={props.isDisabled ?? false}
    >
      <span className={line}>
        <span className={circle}>
          <span className={dot} />
        </span>
      </span>
      <span className={label}>
        {props.label}
        {props.description !== undefined && (
          <span className={description}>{props.description}</span>
        )}
      </span>
    </Radio>
  );
}
