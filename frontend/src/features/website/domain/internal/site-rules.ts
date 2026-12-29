import type { NavigationEntry, NavigationProblem } from "../model/site";

const MAX_LABEL_LENGTH = 100;

const MAX_URL_LENGTH = 2000;

/** https, a host without credentials, and then no spaces or control characters. */
const EXTERNAL_ADDRESS =
  /^https:\/\/[^\s\p{Cc}/?#@\\]+(?:[/?#][^\s\p{Cc}]*)?$/u;

/** The entry as it is saved, without spaces around its texts. */
export function trimmedEntry(entry: NavigationEntry): NavigationEntry {
  const label = entry.label.trim();
  switch (entry.target.kind) {
    case "page":
      return { label, target: entry.target };
    case "external":
      return {
        label,
        target: { kind: "external", url: entry.target.url.trim() },
      };
  }
}

/** What the backend would refuse of the entries (ADR 022). */
export function navigationProblems(
  entries: readonly NavigationEntry[],
): readonly NavigationProblem[] {
  return entries.map(trimmedEntry).flatMap(({ label, target }, index) => {
    // Characters, not UTF-16 code units, as the backend counts.
    const length = [...label].length;
    const labelIsValid = length > 0 && length <= MAX_LABEL_LENGTH;
    const targetIsValid =
      target.kind === "page" ||
      ([...target.url].length <= MAX_URL_LENGTH &&
        EXTERNAL_ADDRESS.test(target.url));
    return [
      ...(labelIsValid ? [] : [{ index, field: "label" } as const]),
      ...(targetIsValid ? [] : [{ index, field: "target" } as const]),
    ];
  });
}
