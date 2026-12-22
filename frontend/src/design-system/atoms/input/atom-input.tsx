import { type ReactElement, useId } from "react";
import { Input } from "react-aria-components";
import { input } from "./atom-input.css.ts";

/**
 * The single-line text input of a field. It takes its value, type,
 * label, and validity from the field container it is placed in. With
 * suggestions, the browser offers them while the user types; any other
 * text stays allowed.
 */
export function AtomInput(props: {
  suggestions?: readonly string[];
}): ReactElement {
  const listId = useId();
  if (props.suggestions === undefined) {
    return <Input className={input} />;
  }
  return (
    <>
      <Input className={input} list={listId} />
      <datalist id={listId}>
        {props.suggestions.map((suggestion) => (
          <option key={suggestion} value={suggestion} />
        ))}
      </datalist>
    </>
  );
}
