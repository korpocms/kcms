import { dayOf } from "../../../../core/clock/public-api/wall-clock";
import type { ListedDateEntry } from "../../domain/public-api/chargieren-facade";
import type { Attendance } from "../views/further-date-texts";

/** A Chargiertermin is past once its day is over; it has no other end. */
export function isPast(
  date: ListedDateEntry,
  timeZone: string,
  now: string,
): boolean {
  return date.date < dayOf(now, timeZone);
}

export function attendanceOf(
  date: ListedDateEntry,
  isDatePast: boolean,
): Attendance {
  if (date.isCancelled) {
    return { kind: "cancelled" };
  }
  if (date.isParticipant) {
    return { kind: isDatePast ? "took-part" : "takes-part" };
  }
  return date.participantCount === 0
    ? { kind: "nobody" }
    : { kind: "others", count: date.participantCount };
}
