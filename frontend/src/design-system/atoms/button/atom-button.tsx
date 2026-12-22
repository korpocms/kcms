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
 * With autoFocus, it takes the focus when it appears, such as Cancel in a
 * confirm dialog. With isFocusableWhenDisabled, a disabled button keeps
 * hover and focus, such as for a tooltip that says why it is disabled.
 */
export function AtomButton(props: {
  label: string;
  onPress?: () => void;
  appearance?: ButtonRole;
  state?: ButtonState;
  type?: "button" | "submit";
  autoFocus?: boolean;
  isFocusableWhenDisabled?: boolean;
}): ReactElement {
  const state = props.state ?? "enabled";
  if (state === "disabled" && props.isFocusableWhenDisabled === true) {
    // A natively disabled button gets neither hover nor focus.
    return (
      <Button
        className={`${base} ${roles[props.appearance ?? "primary"]}`}
        type="button"
        aria-disabled="true"
      >
        {props.label}
      </Button>
    );
  }
  return (
    <Button
      className={`${base} ${roles[props.appearance ?? "primary"]}`}
      type={props.type ?? "button"}
      isDisabled={state === "disabled"}
      isPending={state === "pending"}
      onPress={props.onPress}
      autoFocus={props.autoFocus}
    >
      {state === "pending" && <span className={spinner} aria-hidden="true" />}
      {props.label}
    </Button>
  );
}
