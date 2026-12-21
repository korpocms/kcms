import type { ReactElement } from "react";
import { AtomChip } from "../../atoms/chip/atom-chip.tsx";

// Forbidden: a molecule without the Mol prefix.
export const ChipPair = (props: { first: string; second: string }): ReactElement => (
  <div>
    <AtomChip label={props.first} tone="neutral" />
    <AtomChip label={props.second} tone="neutral" />
  </div>
);
