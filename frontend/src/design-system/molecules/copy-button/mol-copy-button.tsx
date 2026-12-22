import { type ReactElement, useEffect } from "react";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { announcement } from "./mol-copy-button.css.ts";
import { useClipboardCopy } from "./use-clipboard-copy.ts";

/** How long the button shows the outcome before it offers to copy again. */
const OUTCOME_MS = 3000;

/**
 * A quiet button that copies a text, which may span several lines, such
 * as formatted JSON, to the clipboard. For a moment afterwards it reads
 * copiedLabel, or failedLabel if the browser refuses the clipboard, and
 * assistive technology announces the same when the reader is idle.
 */
export function MolCopyButton(props: {
  text: string;
  copyLabel: string;
  copiedLabel: string;
  failedLabel: string;
}): ReactElement {
  const { last, copy, clear } = useClipboardCopy();
  const outcome = last?.text === props.text ? last.outcome : undefined;
  useEffect(() => {
    if (last === null) {
      return;
    }
    const timer = setTimeout(clear, OUTCOME_MS);
    return () => clearTimeout(timer);
  }, [last, clear]);
  const outcomeLabel = labelOf(outcome, props);
  return (
    <>
      <AtomButton
        label={outcomeLabel ?? props.copyLabel}
        appearance="quiet"
        onPress={() => copy(props.text)}
      />
      {/* A live region announces only changes, so it is always there. */}
      <div className={announcement} role="status">
        {outcomeLabel !== undefined && (
          <AtomText text={outcomeLabel} font="body" />
        )}
      </div>
    </>
  );
}

/**
 * The label that shows the outcome of the last copy, if there is one.
 */
function labelOf(
  outcome: "copied" | "refused" | undefined,
  labels: { copiedLabel: string; failedLabel: string },
): string | undefined {
  switch (outcome) {
    case "copied":
      return labels.copiedLabel;
    case "refused":
      return labels.failedLabel;
    case undefined:
      return undefined;
  }
}
