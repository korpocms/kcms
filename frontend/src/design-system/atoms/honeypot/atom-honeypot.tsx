import { type ReactElement, useId } from "react";
import { honeypot } from "./atom-honeypot.css.ts";

/**
 * A form field that people never see, reach by keyboard, or hear, and
 * that browsers do not fill. Bots that fill every field reveal themselves
 * by giving it a value.
 */
export function AtomHoneypot(props: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}): ReactElement {
  const id = useId();
  return (
    <div className={honeypot} aria-hidden="true">
      <label htmlFor={id}>{props.label}</label>
      <input
        id={id}
        name="website"
        type="text"
        tabIndex={-1}
        autoComplete="off"
        value={props.value}
        onChange={(event) => props.onChange(event.target.value)}
      />
    </div>
  );
}
