import type { ReactElement } from "react";
import { AtomChip } from "../../atoms/chip/atom-chip.tsx";

// Forbidden: a molecule that wraps a single atom.
export function MolSingleChip(props: { label: string }): ReactElement {
  return (
    <div>
      <AtomChip label={props.label} tone="neutral" />
    </div>
  );
}
