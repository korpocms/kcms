import { useQuery } from "@tanstack/react-query";
import type { SemesterJubilees } from "../../domain/public-api/semesters-facade";
import { jubileesQuery } from "../view-models/semester-queries";
import { useSemestersFacade } from "./semesters-facade-context";

/**
 * The Semesterjubiläen of the current semester, then of the next if it
 * is recorded, each also without any (PRD 005); or that they load or
 * failed to load.
 */
export type JubileesState =
  | { readonly kind: "loading" }
  | { readonly kind: "failed" }
  | {
      readonly kind: "loaded";
      readonly semesters: readonly SemesterJubilees[];
    };

/** The Semesterjubiläen, such as for the start page. */
export function useJubilees(): JubileesState {
  const query = useQuery(jubileesQuery(useSemestersFacade()));
  switch (query.status) {
    case "pending":
      return { kind: "loading" };
    case "error":
      return { kind: "failed" };
    case "success":
      return { kind: "loaded", semesters: query.data };
  }
}
