import { useMutation } from "@tanstack/react-query";
import {
  type ChangeDefinition,
  type ChangeOutcome,
  isReported,
  mutationOptionsOf,
  type ReportedOutcome,
} from "../internal/change-options";

export type { ReportedOutcome };

/** A change that a view model can start. */
export type Change<Outcome extends ChangeOutcome, Input> = {
  /** Until onOutcome and onSettled are done, with what they wait for. */
  readonly isRunning: boolean;
  /**
   * Starts the change. The optional callback runs after those of the hook,
   * for the latest start only and only while the component is still there,
   * such as to close a dialog or to move on to another page.
   */
  readonly start: (
    input: Input,
    onOutcome?: (outcome: ReportedOutcome<Outcome>) => void,
  ) => void;
};

/**
 * Prepares a change of data on the server, such as saving a form. It is
 * never repeated or cancelled here. A bug in it shows the error page of
 * the route.
 */
export function useChange<Outcome extends ChangeOutcome, Input = void>(
  change: ChangeDefinition<Outcome, Input>,
): Change<Outcome, Input> {
  const mutation = useMutation<Outcome, Error, Input>(
    mutationOptionsOf(change),
  );
  return {
    isRunning: mutation.isPending,
    start: (input, onOutcome) =>
      mutation.mutate(input, {
        onSuccess: (outcome) => {
          if (isReported(outcome)) {
            onOutcome?.(outcome);
          }
        },
      }),
  };
}
