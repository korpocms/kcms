import type { ReactElement, ReactNode } from "react";
import { Button } from "react-aria-components";
import { cardButton } from "./atom-card-button.css.ts";

/**
 * The title of a card that is pressed as a whole, such as one that adds
 * photos to an event: it covers the card, which must be positioned, and
 * rings it on focus. accessibleLabel names it for assistive technology
 * and must contain the visible label.
 */
export function AtomCardButton(props: {
  label: ReactNode;
  accessibleLabel: string;
  onPress: () => void;
}): ReactElement {
  return (
    <Button
      className={cardButton}
      onPress={props.onPress}
      aria-label={props.accessibleLabel}
    >
      {props.label}
    </Button>
  );
}
