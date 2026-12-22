import { useCallback, useState } from "react";

/**
 * The outcome of the last copy: which text, and whether the browser put
 * it on the clipboard or refused, such as without permission or outside a
 * secure context.
 */
export type ClipboardCopy = {
  readonly text: string;
  readonly outcome: "copied" | "refused";
};

/**
 * Copies texts to the clipboard and remembers the outcome of the last
 * copy, or null before the first and after clear; copy and clear keep
 * their identity between renders. It never throws: a
 * browser that refuses the clipboard, or has none, yields "refused".
 */
export function useClipboardCopy(): {
  readonly last: ClipboardCopy | null;
  readonly copy: (text: string) => void;
  readonly clear: () => void;
} {
  const [last, setLast] = useState<ClipboardCopy | null>(null);
  const copy = useCallback((text: string): void => {
    // Outside a secure context the browser has no clipboard at all.
    const clipboard: Clipboard | undefined = navigator.clipboard;
    if (clipboard === undefined) {
      setLast({ text, outcome: "refused" });
      return;
    }
    clipboard.writeText(text).then(
      () => setLast({ text, outcome: "copied" }),
      () => setLast({ text, outcome: "refused" }),
    );
  }, []);
  const clear = useCallback((): void => setLast(null), []);
  return { last, copy, clear };
}
