import { useQuery } from "@tanstack/react-query";
import type { SemesterEntry } from "../../domain/public-api/semesters-facade";
import {
  positionsQuery,
  semesterQuery,
  semestersQuery,
} from "../view-models/semester-queries";
import { useSemestersFacade } from "./semesters-facade-context";

/** A semester by its ID and name. */
export type SemesterRef = { readonly id: string; readonly displayName: string };

/**
 * What is left to do with the semesters: the current and the next
 * semester if no Charge is entered for it, and the Chargen of the
 * previous semester that are not yet discharged and that the caller may
 * discharge, as the server says, with their semester.
 */
export type SemesterTasks = {
  readonly withoutChargen: readonly SemesterRef[];
  readonly undischarged:
    | { readonly semester: SemesterRef; readonly count: number }
    | undefined;
};

/**
 * The open tasks of the semesters, such as for the start page; nothing
 * while loading or after a failure. Enable it only for users who may
 * change semesters: disabled, it never calls the API.
 */
export function useSemesterTasks(enabled: boolean): SemesterTasks {
  const facade = useSemestersFacade();
  const today = localDay(new Date());
  const semesters =
    useQuery({ ...semestersQuery(facade), enabled, retry: false }).data ?? [];
  // Newest first: the next semester stands just before the current one.
  const found = semesters.findIndex((semester) => semester.startsOn <= today);
  const current = found === -1 ? undefined : semesters[found];
  const next = semesters[(found === -1 ? semesters.length : found) - 1];
  const previous = found === -1 ? undefined : semesters[found + 1];
  const positions =
    useQuery({ ...positionsQuery(facade), enabled, retry: false }).data ?? [];
  const charges = new Set(
    positions
      .filter((position) => position.isCharge)
      .map((position) => position.id),
  );
  const currentDetails = useDetails(current, enabled);
  const nextDetails = useDetails(next, enabled);
  const previousDetails = useDetails(previous, enabled);
  const undischarged = (previousDetails?.assignments ?? []).filter(
    (assignment) =>
      charges.has(assignment.positionId) &&
      !assignment.isDischarged &&
      assignment.canDischarge,
  ).length;
  return {
    withoutChargen: [currentDetails, nextDetails].flatMap((entry) =>
      entry === undefined ||
      positions.length === 0 ||
      entry.assignments.some((assignment) => charges.has(assignment.positionId))
        ? []
        : [ref(entry.semester)],
    ),
    undischarged:
      previousDetails === undefined || undischarged === 0
        ? undefined
        : { semester: ref(previousDetails.semester), count: undischarged },
  };
}

function useDetails(semester: SemesterEntry | undefined, enabled: boolean) {
  return useQuery({
    ...semesterQuery(useSemestersFacade(), semester?.id ?? ""),
    enabled: enabled && semester !== undefined,
    retry: false,
  }).data;
}

function ref(semester: SemesterRef): SemesterRef {
  return { id: semester.id, displayName: semester.displayName };
}

function localDay(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
