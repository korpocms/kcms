import type { ReactElement } from "react";
import { Radio } from "react-aria-components";
import {
  circle,
  description,
  dot,
  label,
  line,
  radio,
  swatches,
} from "./atom-radio.css.ts";
import type { SwatchRole } from "./roles/swatch-role.ts";

/**
 * One option of a radio group, with its label beside it and an optional
 * muted description below the label. It must be placed in a radio group,
 * which controls selection and validity; value names the option within
 * the group. swatch shows a colour before the label, which must name it:
 * assistive technology skips the swatch.
 */
export function AtomRadio(props: {
  label: string;
  description?: string;
  value: string;
  isDisabled?: boolean;
  swatch?: SwatchRole;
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
      {props.swatch !== undefined && (
        <span className={line} aria-hidden="true">
          <span className={swatches[props.swatch]} />
        </span>
      )}
      <span className={label}>
        {props.label}
        {props.description !== undefined && (
          <span className={description}>{props.description}</span>
        )}
      </span>
    </Radio>
  );
}
