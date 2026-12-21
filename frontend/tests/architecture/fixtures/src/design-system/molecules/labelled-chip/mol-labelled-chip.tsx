import type { ReactElement } from "react";
// Allowed: a molecule uses a React Aria container.
import { TextField } from "react-aria-components";
import { AtomChip } from "../../atoms/chip/atom-chip.tsx";

// Allowed: the same atom twice counts as two atoms.
export function MolLabelledChip(props: {
  label: string;
  value: string;
}): ReactElement {
  return (
    <TextField>
      <AtomChip label={props.label} tone="neutral" />
      <AtomChip label={props.value} tone="danger" />
    </TextField>
  );
}
