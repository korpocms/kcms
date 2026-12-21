import type { ReactElement } from "react";
import { SwitchButton } from "react-aria-components";
import { control, label, line, thumb, track } from "./atom-switch.css.ts";

/**
 * A switch with its label at the start and the track at the end, as in a
 * settings row. It must be placed in a switch field, which controls
 * selection and connects a description to the switch.
 */
export function AtomSwitch(props: { label: string }): ReactElement {
  return (
    <SwitchButton className={control}>
      <span className={label}>{props.label}</span>
      <span className={line}>
        <span className={track}>
          <span className={thumb} />
        </span>
      </span>
    </SwitchButton>
  );
}
