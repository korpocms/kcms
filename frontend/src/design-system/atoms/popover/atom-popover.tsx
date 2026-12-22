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
  popover,
  trigger,
  triggerRoles,
} from "./atom-popover.css.ts";

/**
 * A primary button with a glyph and a chevron that opens a panel below
 * it, such as a form to decide on the shown record. The label names the
 * button and the panel. The caller controls whether it is open: Escape
 * and a press outside call onOpenChange with false, and focus returns to
 * the button when it closes. With labelChoices, every label the button
 * may show, it keeps the width of the widest, so it does not jump while
 * the label changes. appearance picks the colours of the button,
 * primary unless it says otherwise.
 */
export function AtomPopover(props: {
  label: string;
  labelChoices?: readonly string[];
  appearance?: "primary" | "secondary";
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
      <Popover className={popover} placement="bottom end">
        <Dialog className={dialog} aria-label={props.label}>
          {props.children}
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}
