import type {
  ImportApplyOutcome,
  ImportPreviewEntry,
  ImportPreviewOutcome,
} from "../../domain/public-api/organizations-facade";
import type { ImportPickProblem } from "../views/import-view";
import type { ReportedOutcome } from "../../../../core/query/public-api/use-change";

/**
 * What the pick step tells after a preview or an import did not get
 * through: the refused file with the place in it, or a failure. A
 * preview or an import that got through tells nothing.
 */
export function pickProblemOf(
  outcome: ReportedOutcome<ImportPreviewOutcome | ImportApplyOutcome>,
): ImportPickProblem {
  switch (outcome.kind) {
    case "previewed":
    case "imported":
      return { kind: "none" };
    case "invalidFile":
      return { kind: "invalid", reason: outcome.reason, path: outcome.path };
    case "serverError":
    case "timeout":
    case "unreachable":
    case "invalidResponse":
      return { kind: "failed" };
  }
}

/** Whether the import would add, change, or take over any organization. */
export function changesAnything(preview: ImportPreviewEntry): boolean {
  return (
    preview.added.length + preview.changed.length + preview.takenOver.length > 0
  );
}

/** The one file of those chosen or dropped that the import takes. */
export function fileOf(files: readonly File[]): File | undefined {
  return files[0];
}
