import type { ReactElement } from "react";
import { RadioGroup } from "react-aria-components";
import { AtomFieldError } from "../../atoms/field-error/atom-field-error.tsx";
import { AtomFieldHint } from "../../atoms/field-hint/atom-field-hint.tsx";
import { AtomLabel } from "../../atoms/label/atom-label.tsx";
import { AtomRadio } from "../../atoms/radio/atom-radio.tsx";
import type { SwatchRole } from "../../atoms/radio/roles/swatch-role.ts";
import { field, options } from "./mol-radio-group.css.ts";

/**
 * A labelled choice of exactly one of a few options, listed one below the
 * other, each with an optional description and an optional swatch of the colour
 * its label names, with an optional hint and error. value is the value of the
 * selected option, or null while none is selected. The group is invalid
 * exactly while an error is set; the caller validates. Hint and error
 * describe the group and each option for assistive technology.
 */
export function MolRadioGroup(props: {
  label: string;
  options: readonly {
    value: string;
    label: string;
    description?: string;
    isDisabled?: boolean;
    swatch?: SwatchRole;
  }[];
  value: string | null;
  onChange: (value: string) => void;
  hint?: string;
  error?: string;
  isRequired?: boolean;
  isDisabled?: boolean;
}): ReactElement {
  return (
    <RadioGroup
      className={field}
      value={props.value}
      onChange={props.onChange}
      isRequired={props.isRequired ?? false}
      isDisabled={props.isDisabled ?? false}
      isInvalid={props.error !== undefined}
      validationBehavior="aria"
    >
      <AtomLabel text={props.label} />
      <div className={options}>
        {props.options.map((option) => (
          <AtomRadio
            key={option.value}
            label={option.label}
            description={option.description}
            value={option.value}
            isDisabled={option.isDisabled}
            swatch={option.swatch}
          />
        ))}
      </div>
      <AtomFieldHint text={props.hint} />
      <AtomFieldError text={props.error} />
    </RadioGroup>
  );
}
