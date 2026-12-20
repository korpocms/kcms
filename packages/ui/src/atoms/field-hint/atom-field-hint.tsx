import type { ReactElement } from "react";
import { Text } from "react-aria-components";
import { hint } from "./atom-field-hint.css.ts";

/**
 * A hint below a field that explains what to enter. Inside a field
 * container it describes the field's input for assistive technology.
 * Without a text it renders nothing.
 */
export function AtomFieldHint(props: {
  text: string | undefined;
}): ReactElement | null {
  if (props.text === undefined) {
    return null;
  }
  return (
    <Text slot="description" className={hint}>
      {props.text}
    </Text>
  );
}
