import type { ReactElement, ReactNode } from "react";
import {
  Button,
  Disclosure,
  DisclosurePanel,
  Heading,
} from "react-aria-components";
import { useSectionLevel } from "../panel/panel-context.ts";
import { glyphSvgProps } from "../../icons/glyph-svg.ts";
import { glyphs } from "../../icons/glyphs.ts";
import type { IconGlyph } from "../../icons/icon-glyph.ts";
import {
  chevrons,
  heading,
  leading,
  panelAfterGlyph,
  panels,
  triggers,
} from "./atom-disclosure.css.ts";
import type { DisclosureAppearanceRole } from "./roles/disclosure-appearance-role.ts";

/**
 * A label that shows or hides what is below it: as navigation, an entry
 * over the pages of an area; as section, a section heading over a
 * part of a page, of level 2, or 3 inside a record panel; as detail, a
 * line of a card over a longer text, such as the verses of a song. It starts open
 * with defaultExpanded. glyph, such as the icon of an area, is drawn
 * before the label as decoration; the entries below then line up with
 * the label.
 * accessibleLabel replaces the name assistive technology reads; it must
 * contain the visible label. trailing, such as a badge, sits after the
 * label.
 */
export function AtomDisclosure(props: {
  label: string;
  appearance?: DisclosureAppearanceRole;
  glyph?: IconGlyph;
  defaultExpanded?: boolean;
  accessibleLabel?: string;
  trailing?: ReactNode;
  children: ReactNode;
}): ReactElement {
  const level = useSectionLevel();
  const appearance = props.appearance ?? "navigation";
  const button = (
    <Button
      slot="trigger"
      className={triggers[appearance]}
      aria-label={props.accessibleLabel}
    >
      {props.glyph ? (
        <svg className={leading} {...glyphSvgProps(props.glyph)} />
      ) : null}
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
        <Heading level={level} className={heading}>
          {button}
        </Heading>
      ) : (
        button
      )}
      <DisclosurePanel
        className={props.glyph ? panelAfterGlyph : panels[appearance]}
      >
        {props.children}
      </DisclosurePanel>
    </Disclosure>
  );
}
