import { useJubilees } from "../../features/semesters/presentation/entry/use-jubilees";

/** A member who completes a round number of semesters in a semester. */
export type SemesterJubilee = {
  readonly memberId: string;
  readonly name: string;
  readonly semesterCount: number;
  readonly semesterName: string;
};

/**
 * The Semesterjubiläen for the overview of the start page: members who
 * complete every tenth semester (10, 20, 30, …) in the current or the
 * next semester, from the Semesters feature (PRD 005). Ordered by
 * semester, the current first, then by count, highest first. Undefined
 * while loading or after a failure.
 */
export function useSemesterJubilees(): readonly SemesterJubilee[] | undefined {
  return useJubilees()?.flatMap((semester) =>
    semester.members.map((member) => ({
      ...member,
      semesterName: semester.semester.displayName,
    })),
  );
}
