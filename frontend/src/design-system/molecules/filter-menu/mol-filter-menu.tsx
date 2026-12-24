import { type ReactElement, type ReactNode, useState } from "react";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomPopover } from "../../atoms/popover/atom-popover.tsx";
import { glyphs } from "../../icons/glyphs.ts";
import { panel, sections } from "./mol-filter-menu.css.ts";

/**
 * A button with a filter icon and label that opens the sections of a
 * filter, the children, with a last button that resets them. changed
 * says how many sections differ from their default: while any do, the
 * button is tinted and its label ends with the count, such as
 * "Filter (2)". It keeps the width it needs for count sections, so it
 * does not jump while the count changes.
 */
export function MolFilterMenu(props: {
  label: string;
  changed: number;
  count: number;
  reset: { label: string; onReset: () => void };
  children: ReactNode;
}): ReactElement {
  const [isOpen, setOpen] = useState(false);
  const isFiltered = props.changed > 0;
  return (
    <AtomPopover
      label={isFiltered ? `${props.label} (${props.changed})` : props.label}
      panelLabel={props.label}
      labelChoices={[props.label, `${props.label} (${props.count})`]}
      appearance={isFiltered ? "changed" : "secondary"}
      glyph={glyphs.filter}
      isOpen={isOpen}
      onOpenChange={setOpen}
    >
      <div className={panel}>
        <div className={sections}>{props.children}</div>
        <AtomButton
          label={props.reset.label}
          appearance="quiet"
          state={isFiltered ? "enabled" : "disabled"}
          onPress={props.reset.onReset}
        />
      </div>
    </AtomPopover>
  );
}
