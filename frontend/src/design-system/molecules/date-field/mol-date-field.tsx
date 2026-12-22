import {
  type CalendarDate,
  parseAbsolute,
  parseDate,
  type ZonedDateTime,
  toZoned,
  today,
} from "@internationalized/date";
import type { ReactElement } from "react";
import { DatePicker } from "react-aria-components";
import { AtomCalendar } from "../../atoms/calendar/atom-calendar.tsx";
import { AtomDateInput } from "../../atoms/date-input/atom-date-input.tsx";
import { AtomFieldError } from "../../atoms/field-error/atom-field-error.tsx";
import { AtomFieldHint } from "../../atoms/field-hint/atom-field-hint.tsx";
import { AtomLabel } from "../../atoms/label/atom-label.tsx";
import { field } from "./mol-date-field.css.ts";

/**
 * A labelled date field with an optional hint and error: day, month, and
 * year typed in the order of the locale, or picked from a calendar. The
 * value is a date of the form YYYY-MM-DD, or empty while the date is
 * incomplete. With timeZone, an IANA name such as Europe/Berlin, the
 * field also takes hour and minute as a clock in that zone shows them,
 * whatever the browser's zone, and the value is that moment in UTC, such
 * as 2027-01-16T19:15:00.000Z. The field is invalid exactly while an
 * error is set; the caller validates.
 */
export function MolDateField(props: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  error?: string;
  isRequired?: boolean;
  timeZone?: string;
}): ReactElement {
  const zone = props.timeZone;
  return (
    <DatePicker<CalendarDate | ZonedDateTime>
      className={field}
      value={
        zone === undefined ? toDate(props.value) : toMoment(props.value, zone)
      }
      placeholderValue={
        zone === undefined ? undefined : toZoned(today(zone), zone)
      }
      granularity={zone === undefined ? "day" : "minute"}
      hourCycle={24}
      hideTimeZone={true}
      onChange={(date) =>
        props.onChange(
          date === null
            ? ""
            : zone === undefined
              ? date.toString()
              : toZoned(date, zone).toAbsoluteString(),
        )
      }
      isRequired={props.isRequired ?? false}
      isInvalid={props.error !== undefined}
      validationBehavior="aria"
      shouldForceLeadingZeros={true}
    >
      <AtomLabel text={props.label} />
      <AtomDateInput />
      <AtomFieldHint text={props.hint} />
      <AtomFieldError text={props.error} />
      <AtomCalendar />
    </DatePicker>
  );
}

/** The date of a YYYY-MM-DD value, or null for an empty or other value. */
function toDate(value: string): CalendarDate | null {
  try {
    return parseDate(value);
  } catch {
    return null;
  }
}

/** The moment of a UTC value in the zone, or null for an empty or other value. */
function toMoment(value: string, zone: string): ZonedDateTime | null {
  try {
    return parseAbsolute(value, zone);
  } catch {
    return null;
  }
}
