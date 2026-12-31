import type { ReactElement } from "react";
import { SwitchField } from "react-aria-components";
import { AtomFieldHint } from "../../atoms/field-hint/atom-field-hint.tsx";
import { AtomSwitch } from "../../atoms/switch/atom-switch.tsx";
import { card, description, field } from "./mol-switch-field.css.ts";
import type { SwitchFieldLookRole } from "./roles/switch-field-look-role.ts";

/**
 * A settings row that turns one setting on or off at once: the label and
 * an optional muted description at the start, the switch at the end. The
 * description describes the switch for assistive technology. It has a
 * frame of its own unless its look is row.
 */
export function MolSwitchField(props: {
  label: string;
  isSelected: boolean;
  onChange: (isSelected: boolean) => void;
  description?: string;
  isDisabled?: boolean;
  look?: SwitchFieldLookRole;
}): ReactElement {
  return (
    <SwitchField
      className={(props.look ?? "card") === "card" ? `${field} ${card}` : field}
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
