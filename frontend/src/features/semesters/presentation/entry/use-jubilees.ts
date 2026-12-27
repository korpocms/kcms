import { useQuery } from "@tanstack/react-query";
import type { SemesterJubilees } from "../../domain/public-api/semesters-facade";
import { jubileesQuery } from "../view-models/semester-queries";
import { useSemestersFacade } from "./semesters-facade-context";

/**
 * The Semesterjubiläen of the current semester, then of the next if it
 * is recorded (PRD 005). Undefined while loading or after a failure.
 */
export function useJubilees(): readonly SemesterJubilees[] | undefined {
  return useQuery(jubileesQuery(useSemestersFacade())).data;
}
