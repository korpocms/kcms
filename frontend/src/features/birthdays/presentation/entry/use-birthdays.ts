import { useQuery } from "@tanstack/react-query";
import type {
  BirthdayKind,
  BirthdayView,
} from "../../domain/public-api/birthdays-facade";
import { birthdaysQuery } from "../view-models/birthday-queries";
import { useBirthdaysFacade } from "./birthdays-facade-context";

/**
 * The birthdays from from to before to, each YYYY-MM-DD, oldest first,
 * only the milestones unless kind is all, such as for the timeline of the
 * start page. Undefined while
 * loading or after a failure.
 */
export function useBirthdays(
  from: string,
  to: string,
  kind: BirthdayKind = "milestones",
): readonly BirthdayView[] | undefined {
  return useQuery(birthdaysQuery(useBirthdaysFacade(), from, to, kind)).data;
}
