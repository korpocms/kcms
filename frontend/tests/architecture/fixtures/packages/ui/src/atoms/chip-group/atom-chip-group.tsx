import type { ReactElement } from "react";
// Forbidden: an atom renders another atom, even under an alias.
import { AtomChip as Chip } from "../chip/atom-chip.tsx";

export function AtomChipGroup(props: { label: string }): ReactElement {
  return (
    <div>
      <Chip label={props.label} tone="neutral" />
    </div>
  );
}
