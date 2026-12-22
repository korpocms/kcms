import type { ReactElement, ReactNode } from "react";
import { Button, Dialog, DialogTrigger, Popover } from "react-aria-components";
import { glyphSvgProps } from "../../icons/glyph-svg.ts";
import type { IconGlyph } from "../../icons/icon-glyph.ts";
import { glyphs } from "../../icons/glyphs.ts";
import {
  chevron,
  dialog,
  icon,
  labelReserve,
  labelSlot,
  labelStack,
  popoverWidths,
  trigger,
  triggerRoles,
} from "./atom-popover.css.ts";
import type { PopoverAppearanceRole } from "./roles/popover-appearance-role.ts";
import type { PopoverWidthRole } from "./roles/popover-width-role.ts";

/**
 * A primary button with a glyph and a chevron that opens a panel below
 * it, such as a form to decide on the shown record. The label names the
 * button and the panel; with panelLabel, the panel is named apart, such
 * as when the button shows a value, not what it is for. The caller controls whether it is open: Escape
 * and a press outside call onOpenChange with false, and focus returns to
 * the button when it closes. With labelChoices, every label the button
 * may show, it keeps the width of the widest, so it does not jump while
 * the label changes. appearance picks the colours of the button,
 * primary unless it says otherwise; width picks the width of the panel,
 * narrow unless it says otherwise. A narrow panel ends below the button's
 * end, a wide one starts below its start.
 */
export function AtomPopover(props: {
  label: string;
  panelLabel?: string;
  labelChoices?: readonly string[];
  appearance?: PopoverAppearanceRole;
  width?: PopoverWidthRole;
  glyph: IconGlyph;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  children: ReactNode;
}): ReactElement {
  return (
    <DialogTrigger isOpen={props.isOpen} onOpenChange={props.onOpenChange}>
      <Button
        className={`${trigger} ${triggerRoles[props.appearance ?? "primary"]}`}
      >
        <svg className={icon} {...glyphSvgProps(props.glyph)} />
        <span className={labelSlot}>
          <span className={labelStack}>{props.label}</span>
          {props.labelChoices?.map((choice) => (
            <span key={choice} className={labelReserve} aria-hidden="true">
              {choice}
            </span>
          ))}
        </span>
        <svg className={chevron} {...glyphSvgProps(glyphs.chevronDown)} />
      </Button>
      <Popover
        className={popoverWidths[props.width ?? "narrow"]}
        // A wide panel starts below its button, so it does not reach back
        // over what lies before it, such as the sidebar; where it would
        // overflow the screen, React Aria shifts it.
        placement={props.width === "wide" ? "bottom start" : "bottom end"}
      >
        <Dialog className={dialog} aria-label={props.panelLabel ?? props.label}>
          {props.children}
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}
