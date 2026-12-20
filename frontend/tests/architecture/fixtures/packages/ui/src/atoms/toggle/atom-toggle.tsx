import type { ReactElement } from "react";
import type { ButtonProps } from "react-aria-components";
// Forbidden: vanilla-extract outside a *.css.ts file.
import type { StyleRule } from "@vanilla-extract/css";

// Forbidden: props that expose React Aria and vanilla-extract types.
export function AtomToggle(props: {
  label: string;
  onPress: ButtonProps["onPress"];
  look?: readonly StyleRule[];
}): ReactElement {
  return <span>{props.label}</span>;
}
