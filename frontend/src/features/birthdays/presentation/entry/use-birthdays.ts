import { latestData } from "../../../../core/query/public-api/read";
import { useRead } from "../../../../core/query/public-api/use-read";
import type {
  BirthdayKind,
  BirthdayView,
} from "../../domain/public-api/birthdays-facade";
import { birthdaysRead } from "../view-models/birthday-queries";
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
  return latestData(
    useRead(birthdaysRead(useBirthdaysFacade(), from, to, kind)),
  );
}
