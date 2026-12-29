import { latestData } from "../../../../core/query/public-api/read";
import { useRead } from "../../../../core/query/public-api/use-read";
import type { SemesterEntry } from "../../domain/public-api/semesters-facade";
import { semestersRead } from "../view-models/semester-queries";
import { useSemestersFacade } from "./semesters-facade-context";

/**
 * Every semester, newest first. Undefined while loading, after a failure,
 * or if the caller may not view semesters.
 */
export function useSemesters(): readonly SemesterEntry[] | undefined {
  return latestData(useRead(semestersRead(useSemestersFacade())));
}

/** Whether the semesters are still loading. */
export function useSemestersPending(): boolean {
  return useRead(semestersRead(useSemestersFacade())).kind === "loading";
}
