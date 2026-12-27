import { useQuery } from "@tanstack/react-query";
import type { SemesterEntry } from "../../domain/public-api/semesters-facade";
import {
  positionsQuery,
  semesterQuery,
  semestersQuery,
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
    useQuery({ ...semestersQuery(facade), enabled, retry: false }).data ?? [];
  const around = semestersAround(semesters, localDay(new Date()));
  const positions =
    useQuery({ ...positionsQuery(facade), enabled, retry: false }).data ?? [];
  return semesterTasksOf(positions, {
    current: useDetails(around.current, enabled),
    next: useDetails(around.next, enabled),
    previous: useDetails(around.previous, enabled),
  });
}

function useDetails(semester: SemesterEntry | undefined, enabled: boolean) {
  return useQuery({
    ...semesterQuery(useSemestersFacade(), semester?.id ?? ""),
    enabled: enabled && semester !== undefined,
    retry: false,
  }).data;
}

function localDay(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
