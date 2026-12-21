import type { ReactElement } from "react";
import { SwitchButton, SwitchField, Text } from "react-aria-components";
import {
  control,
  description,
  field,
  line,
  thumb,
  track,
} from "./atom-switch.css.ts";

/**
 * A switch that turns a setting on or off at once, with its label beside
 * it and an optional muted description below the label. The description
 * describes the switch for assistive technology. Without a description it
 * renders none.
 */
export function AtomSwitch(props: {
  label: string;
  isSelected: boolean;
  onChange: (isSelected: boolean) => void;
  description?: string;
  isDisabled?: boolean;
}): ReactElement {
  return (
    <SwitchField
      className={field}
      isSelected={props.isSelected}
      onChange={props.onChange}
      isDisabled={props.isDisabled ?? false}
    >
      <SwitchButton className={control}>
        <span className={line}>
          <span className={track}>
            <span className={thumb} />
          </span>
        </span>
        {props.label}
      </SwitchButton>
      {props.description !== undefined && (
        <Text slot="description" className={description}>
          {props.description}
        </Text>
      )}
    </SwitchField>
  );
}
