import { type ReactElement, type ReactNode, useEffect, useState } from "react";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomPopover } from "../../atoms/popover/atom-popover.tsx";
import { glyphs } from "../../icons/glyphs.ts";
import {
  besidePanel,
  panel,
  sections,
  sheetActions,
} from "./mol-filter-menu.css.ts";

/**
 * A button with a filter icon and label that opens the sections of a
 * filter, the children, with a last button that resets them. changed
 * says how many filters apply: while any do, the button is tinted and its
 * label ends with the count, such as "Filter (2)". It keeps the width it
 * needs for count sections, so it does not jump while the count changes.
 * isResettable says that anything differs from its default, such as the
 * order, which the count leaves out. hasWarning shows a warning icon in
 * place of the filter icon, such as while a part of a search does not
 * apply. On a phone the sections open as a sheet whose footer holds the
 * reset and, with done, a button that closes it; changes apply at once.
 * The caller may control whether it is open with isOpen and onOpenChange;
 * focusedId then names a section, by its data-section attribute, to
 * scroll into view when it opens.
 */
export function MolFilterMenu(props: {
  label: string;
  changed: number;
  count: number;
  isResettable?: boolean;
  hasWarning?: boolean;
  reset: { label: string; onReset: () => void };
  done?: string;
  isOpen?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
  focusedId?: string;
  children: ReactNode;
}): ReactElement {
  const [isOpenHere, setOpenHere] = useState(false);
  const isOpen = props.isOpen ?? isOpenHere;
  const setOpen = props.onOpenChange ?? setOpenHere;
  const focusedId = props.focusedId;
  // The panel mounts after it opens, so the section is found a frame later.
  useEffect(() => {
    if (!isOpen || focusedId === undefined) {
      return;
    }
    const frame = requestAnimationFrame(() =>
      document
        .querySelector(`[data-section="${CSS.escape(focusedId)}"]`)
        ?.scrollIntoView({ block: "start" }),
    );
    return () => cancelAnimationFrame(frame);
  }, [isOpen, focusedId]);
  const isFiltered = props.changed > 0;
  const reset = (
    <AtomButton
      label={props.reset.label}
      appearance="quiet"
      state={isFiltered || props.isResettable === true ? "enabled" : "disabled"}
      onPress={props.reset.onReset}
    />
  );
  return (
    <AtomPopover
      label={isFiltered ? `${props.label} (${props.changed})` : props.label}
      panelLabel={props.label}
      labelChoices={[props.label, `${props.label} (${props.count})`]}
      appearance={isFiltered ? "changed" : "secondary"}
      glyph={props.hasWarning === true ? glyphs.alertCircle : glyphs.filter}
      isOpen={isOpen}
      onOpenChange={setOpen}
      sheet={{
        footer: (
          <div className={sheetActions}>
            {reset}
            {props.done !== undefined && (
              <AtomButton label={props.done} onPress={() => setOpen(false)} />
            )}
          </div>
        ),
      }}
    >
      <div className={panel}>
        <div className={sections}>{props.children}</div>
        <div className={besidePanel}>{reset}</div>
      </div>
    </AtomPopover>
  );
}
