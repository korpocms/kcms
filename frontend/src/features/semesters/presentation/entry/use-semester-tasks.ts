import { latestData } from "../../../../core/query/public-api/read";
import { useRead } from "../../../../core/query/public-api/use-read";
import type { SemesterEntry } from "../../domain/public-api/semesters-facade";
import {
  positionsRead,
  semesterRead,
  semestersRead,
} from "../view-models/semester-queries";
import {
  type SemesterRef,
  type SemesterTasks,
  semesterTasksOf,
  semestersAround,
} from "../view-models/semester-tasks";
import { useSemestersFacade } from "./semesters-facade-context";

export type { SemesterRef, SemesterTasks };

/**
 * The open tasks of the semesters, such as for the start page; nothing
 * while loading or after a failure. Enable it only for users who may
 * change semesters: disabled, it never calls the API.
 */
export function useSemesterTasks(enabled: boolean): SemesterTasks {
  const facade = useSemestersFacade();
  const semesters =
    latestData(useRead(enabled ? semestersRead(facade) : null)) ?? [];
  const around = semestersAround(semesters, localDay(new Date()));
  const positions =
    latestData(useRead(enabled ? positionsRead(facade) : null)) ?? [];
  return semesterTasksOf(positions, {
    current: useDetails(around.current),
    next: useDetails(around.next),
    previous: useDetails(around.previous),
  });
}

/** The details of a semester; without one, it asks for nothing. */
function useDetails(semester: SemesterEntry | undefined) {
  const facade = useSemestersFacade();
  return latestData(
    useRead(semester === undefined ? null : semesterRead(facade, semester.id)),
  );
}

function localDay(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
