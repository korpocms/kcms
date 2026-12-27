import { useQuery } from "@tanstack/react-query";
import type { SemesterEntry } from "../../domain/public-api/semesters-facade";
import { semestersQuery } from "../view-models/semester-queries";
import { useSemestersFacade } from "./semesters-facade-context";

/**
 * Every semester, newest first. Undefined while loading, after a failure,
 * or if the caller may not view semesters.
 */
export function useSemesters(): readonly SemesterEntry[] | undefined {
  return useQuery({ ...semestersQuery(useSemestersFacade()), retry: false })
    .data;
}

/** Whether the semesters are still loading. */
export function useSemestersPending(): boolean {
  return useQuery({ ...semestersQuery(useSemestersFacade()), retry: false })
    .isPending;
}
