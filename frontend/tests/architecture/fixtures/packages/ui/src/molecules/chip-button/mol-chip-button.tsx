import type { ReactElement } from "react";
// Allowed: TextField is a container. Forbidden: Button is a part that
// only atoms wrap.
import { Button, TextField } from "react-aria-components";
import { AtomChip } from "../../atoms/chip/atom-chip.tsx";

export function MolChipButton(props: { label: string }): ReactElement {
  return (
    <TextField>
      <Button>
        <AtomChip label={props.label} tone="neutral" />
      </Button>
      <AtomChip label={props.label} tone="danger" />
    </TextField>
  );
}
