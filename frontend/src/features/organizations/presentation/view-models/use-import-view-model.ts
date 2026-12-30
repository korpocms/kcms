import { useState } from "react";
import { useReadCache } from "../../../../core/query/public-api/read-cache";
import { useChange } from "../../../../core/query/public-api/use-change";
import type {
  ImportPreviewEntry,
  ImportResultEntry,
  OrganizationsFacade,
} from "../../domain/public-api/organizations-facade";
import type { ImportPickProblem, ImportState } from "../views/import-view";
import { changesAnything, fileOf, pickProblemOf } from "./import-flow";
import { ORGANIZATIONS_KEY } from "./organization-queries";

/** The step of the import as the model keeps it, with the chosen file. */
type Step =
  | { readonly kind: "closed" }
  | { readonly kind: "pick"; readonly problem: ImportPickProblem }
  | { readonly kind: "previewing"; readonly file: File }
  | {
      readonly kind: "preview";
      readonly file: File;
      readonly preview: ImportPreviewEntry;
      readonly problem: "none" | "failed";
    }
  | { readonly kind: "done"; readonly result: ImportResultEntry };

const PICK: Step = { kind: "pick", problem: { kind: "none" } };

/**
 * The state and actions of the import from a file (PRD 015): a chosen
 * file is previewed at once, without saving anything; "Importieren"
 * saves it and refreshes the register and the palette. A refused file
 * goes back to the pick step with the place in it. onOpenPalette opens
 * the palette, where the colours the import added get their drawing
 * colours.
 */
export function useImportViewModel(
  facade: OrganizationsFacade,
  links: { readonly onOpenPalette: () => void },
) {
  const cache = useReadCache();
  const [step, setStep] = useState<Step>({ kind: "closed" });

  const preview = useChange({
    run: (file: File) => facade.previewImport(file),
    onOutcome: (outcome, file) =>
      // A preview that comes back after the user moved on is dropped.
      setStep((current) => {
        if (current.kind !== "previewing" || current.file !== file) {
          return current;
        }
        switch (outcome.kind) {
          case "previewed":
            return {
              kind: "preview",
              file,
              preview: outcome.preview,
              problem: "none",
            };
          case "invalidFile":
          case "serverError":
          case "timeout":
          case "unreachable":
          case "invalidResponse":
            return { kind: "pick", problem: pickProblemOf(outcome) };
        }
      }),
  });
  const apply = useChange({
    run: (file: File) => facade.applyImport(file),
    onOutcome: (outcome) =>
      setStep((current) => {
        switch (outcome.kind) {
          case "imported":
            return { kind: "done", result: outcome.result };
          case "invalidFile":
            return { kind: "pick", problem: pickProblemOf(outcome) };
          case "serverError":
          case "timeout":
          case "unreachable":
          case "invalidResponse":
            return current.kind === "preview"
              ? { ...current, problem: "failed" }
              : current;
        }
      }),
    onSettled: () => cache.invalidate(ORGANIZATIONS_KEY),
  });

  const close = () => {
    if (!apply.isRunning) {
      setStep({ kind: "closed" });
    }
  };

  return {
    state: stateOf(step, apply.isRunning),
    onOpen: () => setStep(PICK),
    onFiles: (files: readonly File[]) => {
      const file = fileOf(files);
      if (file === undefined || step.kind !== "pick") {
        return;
      }
      setStep({ kind: "previewing", file });
      preview.start(file);
    },
    onApply: () => {
      if (
        step.kind === "preview" &&
        !apply.isRunning &&
        changesAnything(step.preview)
      ) {
        apply.start(step.file);
      }
    },
    onOtherFile: () => {
      if (!apply.isRunning) {
        setStep(PICK);
      }
    },
    onOpenPalette: () => {
      setStep({ kind: "closed" });
      links.onOpenPalette();
    },
    onClose: close,
  };
}

function stateOf(step: Step, isApplying: boolean): ImportState {
  switch (step.kind) {
    case "closed":
    case "pick":
      return step;
    case "previewing":
      return { kind: "previewing", fileName: step.file.name };
    case "preview":
      return {
        kind: "preview",
        fileName: step.file.name,
        preview: step.preview,
        apply: isApplying
          ? "pending"
          : changesAnything(step.preview)
            ? "enabled"
            : "disabled",
        problem: step.problem,
      };
    case "done":
      return {
        kind: "done",
        added: step.result.added,
        changed: step.result.changed,
        takenOver: step.result.takenOver,
        coloursAdded: step.result.coloursAdded,
      };
  }
}
