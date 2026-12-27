import type { ReactElement } from "react";
import { Button } from "react-aria-components";
import { glyphSvgProps } from "../../icons/glyph-svg.ts";
import { glyphs } from "../../icons/glyphs.ts";
import { button, chevron } from "./atom-back-button.css.ts";

/**
 * The button at the start of a navigation bar that goes back one step,
 * as on iOS: a chevron and the name of the step it returns to, such as
 * "‹ Filter" in a filter opened from the filter menu.
 */
export function AtomBackButton(props: {
  label: string;
  onPress: () => void;
}): ReactElement {
  return (
    <Button className={button} onPress={props.onPress}>
      <svg className={chevron} {...glyphSvgProps(glyphs.chevronLeft)} />
      {props.label}
    </Button>
  );
}
