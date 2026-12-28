import type {
  PositionEntry,
  SemesterDetails,
  SemesterEntry,
} from "../../domain/public-api/semesters-facade";

/** A semester by its ID and name. */
export type SemesterRef = { readonly id: string; readonly displayName: string };

/**
 * What is left to do with the semesters: the current and the next
 * semester if no Charge is entered for it, and the Chargen of the
 * previous semester the Convent has not decided on yet and that the
 * caller may decide, as the server says, with their semester. Nothing is
 * left to do once they are entered or decided.
 */
export type SemesterTasks = {
  readonly withoutChargen: readonly SemesterRef[];
  readonly undischarged:
    | { readonly semester: SemesterRef; readonly count: number }
    | undefined;
};

/**
 * The semesters around today, newest first as the list comes, on the day
 * today, YYYY-MM-DD: the current one, the one after, and the one before.
 */
export function semestersAround(
  semesters: readonly SemesterEntry[],
  today: string,
): {
  readonly current: SemesterEntry | undefined;
  readonly next: SemesterEntry | undefined;
  readonly previous: SemesterEntry | undefined;
} {
  const found = semesters.findIndex((semester) => semester.startsOn <= today);
  return {
    current: found === -1 ? undefined : semesters[found],
    next: semesters[(found === -1 ? semesters.length : found) - 1],
    previous: found === -1 ? undefined : semesters[found + 1],
  };
}

/**
 * The tasks from the details of the semesters around today, each
 * undefined while it loads or if there is none; nothing while the
 * positions load, as no Charge is known without them.
 */
export function semesterTasksOf(
  positions: readonly PositionEntry[],
  details: {
    readonly current: SemesterDetails | undefined;
    readonly next: SemesterDetails | undefined;
    readonly previous: SemesterDetails | undefined;
  },
): SemesterTasks {
  const charges = new Set(
    positions
      .filter((position) => position.isCharge)
      .map((position) => position.id),
  );
  const undischarged = (details.previous?.assignments ?? []).filter(
    (assignment) =>
      charges.has(assignment.positionId) &&
      assignment.isDischarged === null &&
      assignment.canDischarge,
  ).length;
  return {
    withoutChargen: [details.current, details.next].flatMap((entry) =>
      entry === undefined ||
      charges.size === 0 ||
      entry.assignments.some((assignment) => charges.has(assignment.positionId))
        ? []
        : [ref(entry.semester)],
    ),
    undischarged:
      details.previous === undefined || undischarged === 0
        ? undefined
        : { semester: ref(details.previous.semester), count: undischarged },
  };
}

function ref(semester: SemesterRef): SemesterRef {
  return { id: semester.id, displayName: semester.displayName };
}
