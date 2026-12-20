// Allowed: an atom wraps any part of React Aria, takes a role, and
// renders HTML elements.
import type { ReactElement } from "react";
import { Button } from "react-aria-components";
import { chip } from "./atom-chip.css.ts";
import type { ChipToneRole } from "./roles/chip-tone-role.ts";

export function AtomChip(props: {
  label: string;
  tone: ChipToneRole;
}): ReactElement {
  return (
    <Button className={chip}>
      <span>{props.label}</span>
    </Button>
  );
}
