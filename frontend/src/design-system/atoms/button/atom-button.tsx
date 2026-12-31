import type { ReactElement } from "react";
import { Button } from "react-aria-components";
import { base, glyphOnly, icon, roles, spinner } from "./atom-button.css.ts";
import { glyphSvgProps } from "../../icons/glyph-svg.ts";
import type { IconGlyph } from "../../icons/icon-glyph.ts";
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
 * With glyph, it shows only the glyph, and the label names it for
 * assistive technology. With isSelected, it switches something on and
 * off, such as a panel, and is highlighted while on. accessibleLabel
 * replaces the name assistive technology reads, such as where several
 * buttons share a label; it must start with the visible label.
 */
export function AtomButton(props: {
  label: string;
  accessibleLabel?: string;
  onPress?: () => void;
  appearance?: ButtonRole;
  state?: ButtonState;
  type?: "button" | "submit";
  autoFocus?: boolean;
  isFocusableWhenDisabled?: boolean;
  glyph?: IconGlyph;
  isSelected?: boolean;
}): ReactElement {
  const state = props.state ?? "enabled";
  const className = `${base} ${roles[props.appearance ?? "primary"]} ${props.glyph === undefined ? "" : glyphOnly}`;
  const content =
    props.glyph === undefined ? (
      props.label
    ) : (
      <svg className={icon} {...glyphSvgProps(props.glyph)} />
    );
  const name =
    props.accessibleLabel ??
    (props.glyph === undefined ? undefined : props.label);
  if (state === "disabled" && props.isFocusableWhenDisabled === true) {
    // A natively disabled button gets neither hover nor focus.
    return (
      <Button
        className={className}
        type="button"
        aria-disabled="true"
        aria-label={name}
      >
        {content}
      </Button>
    );
  }
  return (
    <Button
      className={className}
      type={props.type ?? "button"}
      aria-label={name}
      aria-pressed={props.isSelected}
      isDisabled={state === "disabled"}
      isPending={state === "pending"}
      onPress={props.onPress}
      autoFocus={props.autoFocus}
    >
      {state === "pending" && <span className={spinner} aria-hidden="true" />}
      {content}
    </Button>
  );
}
