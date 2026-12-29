import { useRead } from "../../../../core/query/public-api/use-read";
import type { SemesterJubilees } from "../../domain/public-api/semesters-facade";
import { jubileesRead } from "../view-models/semester-queries";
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
  const jubilees = useRead(jubileesRead(useSemestersFacade()));
  switch (jubilees.kind) {
    case "idle":
    case "loading":
      return { kind: "loading" };
    case "failed":
      return { kind: "failed" };
    case "loaded":
      return { kind: "loaded", semesters: jubilees.data };
  }
}
