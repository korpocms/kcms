import type { ReactElement, ReactNode } from "react";
import { Button, Disclosure, DisclosurePanel } from "react-aria-components";
import { glyphSvgProps } from "../../icons/glyph-svg.ts";
import { glyphs } from "../../icons/glyphs.ts";
import { chevron, panel, trigger } from "./atom-disclosure.css.ts";

/**
 * A navigation entry that shows or hides the entries below it, such as
 * the pages of an area. It starts open with defaultExpanded.
 * accessibleLabel replaces the name assistive technology reads; it must
 * contain the visible label. trailing, such as a badge, sits after the
 * label.
 */
export function AtomDisclosure(props: {
  label: string;
  defaultExpanded?: boolean;
  accessibleLabel?: string;
  trailing?: ReactNode;
  children: ReactNode;
}): ReactElement {
  return (
    <Disclosure defaultExpanded={props.defaultExpanded}>
      <Button
        slot="trigger"
        className={trigger}
        aria-label={props.accessibleLabel}
      >
        {props.label}
        {props.trailing ? " " : null}
        {props.trailing}
        <svg className={chevron} {...glyphSvgProps(glyphs.chevronDown)} />
      </Button>
      <DisclosurePanel className={panel}>{props.children}</DisclosurePanel>
    </Disclosure>
  );
}
