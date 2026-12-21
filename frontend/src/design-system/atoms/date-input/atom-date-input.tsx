import type { ReactElement } from "react";
import { Button, DateInput, DateSegment, Group } from "react-aria-components";
import { glyphSvgProps } from "../../icons/glyph-svg.ts";
import { glyphs } from "../../icons/glyphs.ts";
import { button, group, icon, input, segment } from "./atom-date-input.css.ts";

/**
 * The input of a date field: one segment each for day, month, and year in
 * the order of the locale, and a button that opens the calendar. It takes
 * its value, label, and validity from the date picker it is placed in.
 */
export function AtomDateInput(): ReactElement {
  return (
    <Group className={group}>
      <DateInput className={input}>
        {(part) => <DateSegment segment={part} className={segment} />}
      </DateInput>
      <Button className={button}>
        <svg className={icon} {...glyphSvgProps(glyphs.calendar)} />
      </Button>
    </Group>
  );
}
