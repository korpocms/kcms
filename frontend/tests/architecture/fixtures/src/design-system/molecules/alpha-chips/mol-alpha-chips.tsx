import type { ReactElement } from "react";
import { AtomChip } from "../../atoms/chip/atom-chip.tsx";
import type { AlphaChipsKindRole } from "./roles/alpha-chips-kind-role.ts";

// Forbidden: the path, the name, a prop, and role values name features.
export function MolAlphaChips(props: {
  label: string;
  betaIds: readonly string[];
  kind: AlphaChipsKindRole;
}): ReactElement {
  return (
    <div>
      <AtomChip label={props.label} tone="neutral" />
      <AtomChip label={props.betaIds.join()} tone="neutral" />
    </div>
  );
}
