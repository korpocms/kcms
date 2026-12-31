import {
  dayOf,
  momentAt,
  startOfDay,
  wallClock,
} from "../../../../core/clock/public-api/wall-clock";
import type {
  ChargierenDateEntry,
  DateInputEntry,
} from "../../domain/public-api/chargieren-facade";
import type { DateForm } from "../views/date-editor-view";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** "19", "19:30", "19.30", or "1930", also with "Uhr" behind it. */
const TIME = /^(\d{1,2})(?:[:.]?(\d{2}))?(?:\s*uhr)?$/i;

const NO_PROBLEMS = {
  nameProblem: "none",
  hostProblem: "none",
  dateProblem: "none",
  timeProblem: "none",
} as const;

/** The form of a new Chargiertermin, which starts without a time. */
export const EMPTY_FORM: DateForm = {
  name: "",
  hostId: "",
  date: "",
  time: "",
  location: "",
  dressCode: "",
  isCancelled: false,
  ...NO_PROBLEMS,
};

/** The form of an existing Chargiertermin. */
export function formOf(date: ChargierenDateEntry): DateForm {
  const clock = wallClock(date.startsAt, date.timeZone);
  return {
    ...EMPTY_FORM,
    name: date.name,
    hostId: date.host?.id ?? "",
    date: dayOf(date.startsAt, date.timeZone),
    time: date.isAllDay ? "" : timeText(clock.hour, clock.minute),
    location: date.location,
    dressCode: date.dressCode,
    isCancelled: date.isCancelled,
  };
}

/** The typed form; a field loses its problem once it changes. */
export function typed(last: DateForm, next: DateForm): DateForm {
  return {
    ...next,
    nameProblem: next.name === last.name ? last.nameProblem : "none",
    hostProblem: next.hostId === last.hostId ? last.hostProblem : "none",
    dateProblem: next.date === last.date ? last.dateProblem : "none",
    timeProblem: next.time === last.time ? last.timeProblem : "none",
  };
}

/**
 * The form with its problems, and the Chargiertermin to send if it has
 * none. Day and time are read in the time zone of the installation.
 */
export function checkedForm(
  form: DateForm,
  timeZone: string,
): { readonly form: DateForm; readonly input: DateInputEntry | null } {
  const isAllDay = form.time.trim() === "";
  const time = isAllDay ? "" : parsedTime(form.time);
  const checked: DateForm = {
    ...form,
    ...NO_PROBLEMS,
    nameProblem: form.name.trim() === "" ? "invalid" : "none",
    dateProblem: DATE.test(form.date) ? "none" : "invalid",
    timeProblem: time === null ? "invalid" : "none",
  };
  if (
    time === null ||
    checked.nameProblem === "invalid" ||
    checked.dateProblem === "invalid"
  ) {
    return { form: checked, input: null };
  }
  return {
    form: checked,
    input: {
      name: form.name,
      startsAt: isAllDay
        ? startOfDay(form.date, timeZone)
        : momentAt(form.date, time, timeZone),
      isAllDay,
      location: form.location,
      dressCode: form.dressCode,
      hostId: form.hostId === "" ? null : form.hostId,
      isCancelled: form.isCancelled,
    },
  };
}

/** A typed time as HH:MM, or null if it is none. */
function parsedTime(text: string): string | null {
  const match = TIME.exec(text.trim());
  if (match === null) {
    return null;
  }
  const hour = Number(match[1]);
  const minute = Number(match[2] ?? 0);
  return hour > 23 || minute > 59 ? null : timeText(hour, minute);
}

function timeText(hour: number, minute: number): string {
  return [hour, minute].map((part) => String(part).padStart(2, "0")).join(":");
}
