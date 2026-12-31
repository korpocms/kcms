import type { MouseEvent, ReactElement } from "react";
import { AtomChip } from "../../atoms/chip/atom-chip.tsx";
import { openInPlace } from "../../atoms/link/open-in-place.ts";
import type { ChipToneRole } from "../../atoms/chip/roles/chip-tone-role.ts";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import {
  blank,
  cell,
  chipList,
  dayHead,
  dayList,
  dayNumber,
  grid,
  holidayName,
  openableCell,
  today,
  weekday,
  weekdays,
} from "./org-month-grid.css.ts";

/**
 * An entry of a day in a month grid: its title above meta, such as the
 * time. With onOpen, a plain click opens it in place, such as in a panel,
 * instead of following href; isSelected marks the entry open there.
 * isQuiet sets it behind the other entries, such as a date elsewhere;
 * markLabel ticks it and says what the tick means.
 */
export type MonthGridChip = {
  readonly id: string;
  readonly label: string;
  readonly meta?: string;
  readonly href?: string;
  readonly tone: ChipToneRole;
  readonly isAllDay?: boolean;
  readonly isStruck?: boolean;
  readonly isMuted?: boolean;
  readonly isQuiet?: boolean;
  readonly markLabel?: string;
  readonly isSelected?: boolean;
  readonly onOpen?: () => void;
};

/**
 * A day of a month grid, YYYY-MM-DD, with its entries.
 */
export type MonthGridDay = {
  readonly date: string;
  readonly chips: readonly MonthGridChip[];
};

/**
 * A month as a calendar grid, weeks from Monday, at least as high as the
 * screen, filled up to whole weeks with the neighbouring months' dates,
 * shown faintly on a muted ground. Days that days leaves out are empty;
 * today, YYYY-MM-DD, has its number filled. weekdayNames are the seven column headings from Monday. month
 * counts from 1; label names the grid, such as "Dezember 2026".
 * holidays names days by date, YYYY-MM-DD, such as "Neujahr".
 * With onDayOpen, a click on a day outside its entries calls it with the
 * day, such as to create an entry there. A click with Alt held, on a Mac
 * the Option key, calls onDayOpenAlternative instead where it is given,
 * such as to create an entry of another kind.
 */
export function OrgMonthGrid(props: {
  label: string;
  year: number;
  month: number;
  weekdayNames: readonly string[];
  days: readonly MonthGridDay[];
  today?: string;
  holidays?: ReadonlyMap<string, string>;
  onDayOpen?: (date: string) => void;
  onDayOpenAlternative?: (date: string) => void;
}): ReactElement {
  const first = new Date(Date.UTC(props.year, props.month - 1, 1));
  const leading = (first.getUTCDay() + 6) % 7;
  const length = new Date(Date.UTC(props.year, props.month, 0)).getUTCDate();
  const previousLength = new Date(
    Date.UTC(props.year, props.month - 1, 0),
  ).getUTCDate();
  const trailing = (7 - ((leading + length) % 7)) % 7;
  const prefix = `${props.year}-${String(props.month).padStart(2, "0")}-`;
  const chipsOf = new Map(props.days.map((day) => [day.date, day.chips]));
  return (
    <div className={grid}>
      <div className={weekdays} aria-hidden={true}>
        {props.weekdayNames.map((name) => (
          <div key={name} className={weekday}>
            <AtomText text={name} font="eyebrow" color="muted" />
          </div>
        ))}
      </div>
      <ol className={dayList} aria-label={props.label}>
        {Array.from({ length: leading }, (_, index) =>
          outsideDay(`before-${index}`, previousLength - leading + index + 1),
        )}
        {Array.from({ length }, (_, index) => {
          const date = `${prefix}${String(index + 1).padStart(2, "0")}`;
          const isToday = date === props.today;
          const holiday = props.holidays?.get(date);
          return (
            // biome-ignore lint/a11y/useKeyWithClickEvents: keyboards create through the page's own button; a focusable cell per day would add some 30 tab stops a month.
            <li
              key={date}
              className={`${cell} ${props.onDayOpen === undefined ? "" : openableCell}`}
              aria-current={isToday ? "date" : undefined}
              onClick={dayOpener(
                props.onDayOpen,
                props.onDayOpenAlternative,
                date,
              )}
            >
              <div className={dayHead}>
                <div className={`${dayNumber} ${isToday ? today : ""}`}>
                  <AtomText
                    text={String(index + 1)}
                    font="label"
                    color="inherit"
                  />
                </div>
                {holiday !== undefined && (
                  <div className={holidayName} title={holiday}>
                    <AtomText text={holiday} font="body-small" color="muted" />
                  </div>
                )}
              </div>
              <ul className={chipList}>
                {(chipsOf.get(date) ?? []).map((chip) => (
                  <li key={chip.id} onClickCapture={openInPlace(chip.onOpen)}>
                    <AtomChip
                      label={chip.label}
                      meta={chip.meta}
                      href={chip.href}
                      tone={chip.tone}
                      isAllDay={chip.isAllDay}
                      isStruck={chip.isStruck}
                      isMuted={chip.isMuted}
                      isQuiet={chip.isQuiet}
                      markLabel={chip.markLabel}
                      isSelected={chip.isSelected}
                    />
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
        {Array.from({ length: trailing }, (_, index) =>
          outsideDay(`after-${index}`, index + 1),
        )}
      </ol>
    </div>
  );
}

/** A day of the previous or next month, filling up a week. */
function outsideDay(key: string, day: number): ReactElement {
  return (
    <li key={key} className={blank} aria-hidden={true}>
      <div className={dayNumber}>
        <AtomText text={String(day)} font="label" color="faint" />
      </div>
    </li>
  );
}

/**
 * A click handler for a day that ignores clicks on its entries. Pointer
 * only: keyboards reach creating through the page's own button.
 */
function dayOpener(
  onDayOpen: ((date: string) => void) | undefined,
  onDayOpenAlternative: ((date: string) => void) | undefined,
  date: string,
): ((event: MouseEvent) => void) | undefined {
  if (onDayOpen === undefined) {
    return undefined;
  }
  return (event) => {
    if (
      !(event.target instanceof Element) ||
      event.target.closest("a, button") === null
    ) {
      const open = event.altKey ? onDayOpenAlternative : undefined;
      (open ?? onDayOpen)(date);
    }
  };
}
