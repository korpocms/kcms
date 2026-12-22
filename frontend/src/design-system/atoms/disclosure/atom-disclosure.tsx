import type { ReactElement, ReactNode } from "react";
import {
  Button,
  Disclosure,
  DisclosurePanel,
  Heading,
} from "react-aria-components";
import { glyphSvgProps } from "../../icons/glyph-svg.ts";
import { glyphs } from "../../icons/glyphs.ts";
import { chevrons, heading, panels, triggers } from "./atom-disclosure.css.ts";
import type { DisclosureAppearanceRole } from "./roles/disclosure-appearance-role.ts";

/**
 * A label that shows or hides what is below it: as navigation, an entry
 * over the pages of an area; as section, a second-level heading over a
 * part of a page. It starts open with defaultExpanded.
 * accessibleLabel replaces the name assistive technology reads; it must
 * contain the visible label. trailing, such as a badge, sits after the
 * label.
 */
export function AtomDisclosure(props: {
  label: string;
  appearance?: DisclosureAppearanceRole;
  defaultExpanded?: boolean;
  accessibleLabel?: string;
  trailing?: ReactNode;
  children: ReactNode;
}): ReactElement {
  const appearance = props.appearance ?? "navigation";
  const button = (
    <Button
      slot="trigger"
      className={triggers[appearance]}
      aria-label={props.accessibleLabel}
    >
      {props.label}
      {props.trailing ? " " : null}
      {props.trailing}
      <svg
        className={chevrons[appearance]}
        {...glyphSvgProps(glyphs.chevronDown)}
      />
    </Button>
  );
  return (
    <Disclosure defaultExpanded={props.defaultExpanded}>
      {appearance === "section" ? (
        <Heading level={2} className={heading}>
          {button}
        </Heading>
      ) : (
        button
      )}
      <DisclosurePanel className={panels[appearance]}>
        {props.children}
      </DisclosurePanel>
    </Disclosure>
  );
}
