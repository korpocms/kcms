import type { ReactElement } from "react";
import {
  Button,
  Calendar,
  CalendarCell,
  CalendarGrid,
  Dialog,
  Heading,
  Popover,
} from "react-aria-components";
import { glyphSvgProps } from "../../icons/glyph-svg.ts";
import { glyphs } from "../../icons/glyphs.ts";
import {
  calendar,
  cell,
  grid,
  header,
  heading,
  icon,
  nav,
  popover,
} from "./atom-calendar.css.ts";

/**
 * The calendar of a date field, shown in a popover below its input: a
 * month with buttons to the previous and next month. It takes its value
 * and its open state from the date picker it is placed in.
 */
export function AtomCalendar(): ReactElement {
  return (
    <Popover className={popover} placement="bottom start">
      <Dialog>
        <Calendar className={calendar}>
          <header className={header}>
            <Button slot="previous" className={nav}>
              <svg className={icon} {...glyphSvgProps(glyphs.chevronLeft)} />
            </Button>
            <Heading className={heading} />
            <Button slot="next" className={nav}>
              <svg className={icon} {...glyphSvgProps(glyphs.chevronRight)} />
            </Button>
          </header>
          <CalendarGrid className={grid}>
            {(date) => <CalendarCell date={date} className={cell} />}
          </CalendarGrid>
        </Calendar>
      </Dialog>
    </Popover>
  );
}
