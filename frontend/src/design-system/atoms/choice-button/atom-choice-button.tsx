import type { ReactElement } from "react";
import { Button, ButtonContext } from "react-aria-components";
import { button } from "./atom-choice-button.css.ts";

/**
 * A small button tinted like a filter tag that picks one value, such as
 * the status "Fux" offered to fix a search that misses it.
 */
export function AtomChoiceButton(props: {
  label: string;
  onPress: () => void;
}): ReactElement {
  return (
    // A field around the button, such as a search field, must not turn it
    // into its own, such as its clear button.
    <ButtonContext.Provider value={null}>
      <Button className={button} onPress={props.onPress}>
        {props.label}
      </Button>
    </ButtonContext.Provider>
  );
}
