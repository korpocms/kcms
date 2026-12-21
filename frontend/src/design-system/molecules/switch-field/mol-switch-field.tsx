import type { ReactElement } from "react";
import { SwitchField } from "react-aria-components";
import { AtomFieldHint } from "../../atoms/field-hint/atom-field-hint.tsx";
import { AtomSwitch } from "../../atoms/switch/atom-switch.tsx";
import { description, field } from "./mol-switch-field.css.ts";

/**
 * A settings row that turns one setting on or off at once: the label and
 * an optional muted description at the start, the switch at the end. The
 * description describes the switch for assistive technology.
 */
export function MolSwitchField(props: {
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
      <AtomSwitch label={props.label} />
      <div className={description}>
        <AtomFieldHint text={props.description} />
      </div>
    </SwitchField>
  );
}
