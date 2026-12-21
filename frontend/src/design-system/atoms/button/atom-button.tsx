import type { ReactElement } from "react";
import { Button } from "react-aria-components";
import { base, roles, spinner } from "./atom-button.css.ts";
import type { ButtonRole } from "./roles/button-role.ts";
import type { ButtonState } from "./state/button-state.ts";

/**
 * A button that starts an action. It responds to pointer, touch, and
 * keyboard alike. While pending it shows a spinner, tells assistive
 * technology that it is busy, and cannot be pressed, but keeps its focus.
 * A submit button needs no onPress: its form handles the submission.
 */
export function AtomButton(props: {
  label: string;
  onPress?: () => void;
  appearance?: ButtonRole;
  state?: ButtonState;
  type?: "button" | "submit";
}): ReactElement {
  const state = props.state ?? "enabled";
  return (
    <Button
      className={`${base} ${roles[props.appearance ?? "primary"]}`}
      type={props.type ?? "button"}
      isDisabled={state === "disabled"}
      isPending={state === "pending"}
      onPress={props.onPress}
    >
      {state === "pending" && <span className={spinner} aria-hidden="true" />}
      {props.label}
    </Button>
  );
}
