import { allowedDistance, editDistance } from "./edit-distance";
import { fold } from "./fold";

/** Whether a folded typed value matches a folded name at one level. */
type Level = (typed: string, name: string) => boolean;

const wordsOf = (text: string): string[] =>
  text.split(/[\s-]+/u).filter((word) => word !== "");

/** As the backend's guesses do, a word may also be a typo of a word's start. */
const isTypoOf = (word: string, candidate: string): boolean =>
  Math.min(
    editDistance(word, candidate),
    editDistance(word, candidate.slice(0, word.length)),
  ) <= allowedDistance(word);

const exact: Level = (typed, name) => typed === name;

/**
 * The levels of PRD 011, "Filter values match like names", from best to
 * worst: exact, word start, contained, guess.
 */
export const NAME_LEVELS: readonly Level[] = [
  exact,
  (typed, name) =>
    wordsOf(typed).every((word) =>
      wordsOf(name).some((part) => part.startsWith(word)),
    ),
  (typed, name) => wordsOf(typed).every((word) => name.includes(word)),
  (typed, name) =>
    wordsOf(typed).every((word) =>
      wordsOf(name).some((part) => isTypoOf(word, part)),
    ),
];

/** The one level of keywords with fixed words, such as typ: or format:. */
export const WORD_LEVELS: readonly Level[] = [exact];

/**
 * The candidates a typed value means: those of the first level that
 * finds any, ignoring case and accents. A * skips the exact level and
 * stands for any letters, so * alone means every candidate.
 */
export function resolve<T>(
  typed: string,
  candidates: readonly T[],
  spellingsOf: (candidate: T) => readonly string[],
  levels: readonly Level[],
): T[] {
  const query = fold(typed.replaceAll("*", " ")).trim();
  const tried = typed.includes("*")
    ? levels.filter((level) => level !== exact)
    : levels;
  for (const level of tried) {
    const found = candidates.filter((candidate) =>
      spellingsOf(candidate).some((spelling) => level(query, fold(spelling))),
    );
    if (found.length > 0) {
      return found;
    }
  }
  return [];
}
