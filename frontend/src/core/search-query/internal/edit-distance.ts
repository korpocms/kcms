/**
 * The number of single-letter insertions, deletions, substitutions, and
 * swaps of neighbouring letters that turn a into b (optimal string
 * alignment), so that "mitlgied" is one step from "mitglied".
 */
export function editDistance(a: string, b: string): number {
  const rows: number[][] = [];
  for (let i = 0; i <= a.length; i++) {
    rows.push([i]);
  }
  const first = rows[0] ?? [];
  for (let j = 1; j <= b.length; j++) {
    first[j] = j;
  }
  const at = (i: number, j: number): number => rows[i]?.[j] ?? 0;
  for (let i = 1; i <= a.length; i++) {
    const row = rows[i] ?? [];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(
        at(i - 1, j) + 1,
        at(i, j - 1) + 1,
        at(i - 1, j - 1) + cost,
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, at(i - 2, j - 2) + 1);
      }
      row[j] = best;
    }
  }
  return at(a.length, b.length);
}

/**
 * How many steps a word of this length may be away from a keyword to be
 * read as a typo of it, as for guesses in the backend (ADR 044): none up
 * to 4 letters, one up to 8, else two. Short words such as "vom" stay
 * text instead of becoming a typo of "von".
 */
export function allowedDistance(word: string): number {
  if (word.length <= 4) {
    return 0;
  }
  return word.length <= 8 ? 1 : 2;
}

/**
 * The candidate closest to word within the allowed distance, the first
 * one on a tie, or null. minimum raises the allowed distance for short
 * words where the context makes a typo likely, such as a value of typ:.
 */
export function closest(
  word: string,
  candidates: readonly string[],
  minimum = 0,
): string | null {
  const allowed = Math.max(allowedDistance(word), minimum);
  let best: string | null = null;
  let bestDistance = allowed + 1;
  for (const candidate of candidates) {
    const distance = editDistance(word, candidate);
    if (distance > 0 && distance < bestDistance) {
      best = candidate;
      bestDistance = distance;
    }
  }
  return best;
}
