/** What a change came to: a success, a refusal, or a request failure. */
export type ChangeOutcome = { readonly kind: string };

/** An outcome as a caller sees it: a change is never cancelled (ADR 051). */
export type ReportedOutcome<Outcome extends ChangeOutcome> = Exclude<
  Outcome,
  { readonly kind: "cancelled" }
>;

/**
 * A change of data on the server. onOutcome gets everything it can come
 * to, so one switch over kind handles the success, the refusals, and the
 * request failures. onSettled runs after it, whatever the outcome. A
 * promise that one of them returns keeps the change running, such as
 * until the changed data has loaded again. Both run even if the user has
 * left the page meanwhile.
 */
export type ChangeDefinition<Outcome extends ChangeOutcome, Input> = {
  readonly run: (input: Input) => Promise<Outcome>;
  readonly onOutcome?: (
    outcome: ReportedOutcome<Outcome>,
    input: Input,
  ) => Promise<void> | void;
  readonly onSettled?: (input: Input) => Promise<void> | void;
};

/** The options of TanStack Query for a change. */
export function mutationOptionsOf<Outcome extends ChangeOutcome, Input>(
  change: ChangeDefinition<Outcome, Input>,
) {
  return {
    mutationFn: (input: Input) => change.run(input),
    onSuccess: (outcome: Outcome, input: Input) =>
      isReported(outcome) ? change.onOutcome?.(outcome, input) : undefined,
    onSettled: (
      _outcome: Outcome | undefined,
      _error: Error | null,
      input: Input,
    ) => change.onSettled?.(input),
    // Failures are outcomes, so only a bug rejects.
    throwOnError: true,
    // Without a connection the change fails at once. TanStack Query would
    // otherwise hold it back and send it later, when nobody expects it.
    networkMode: "always" as const,
  };
}

export function isReported<Outcome extends ChangeOutcome>(
  outcome: Outcome,
): outcome is ReportedOutcome<Outcome> {
  return outcome.kind !== "cancelled";
}
