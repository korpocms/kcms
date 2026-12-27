import { fold } from "./fold";

/** Whether a folded typed value matches a folded name at one level. */
type Level = (typed: string, name: string) => boolean;

const wordsOf = (text: string): string[] =>
  text.split(/[\s-]+/u).filter((word) => word !== "");

const exact: Level = (typed, name) => typed === name;

/** Every typed word starts a word of the name. */
const prefix: Level = (typed, name) =>
  wordsOf(typed).every((word) =>
    wordsOf(name).some((part) => part.startsWith(word)),
  );

/** The whole name, where each * stands for any letters. */
const wildcard: Level = (typed, name) =>
  new RegExp(
    `^${typed
      .split("*")
      .map((part) => part.replace(/[.+?^${}()|[\]\\]/gu, "\\$&"))
      .join(".*")}$`,
    "u",
  ).test(name);

/**
 * The levels of PRD 011, "Filter values match like names": exact, then
 * prefix. Names are never guessed; only free words are.
 */
export const NAME_LEVELS: readonly Level[] = [exact, prefix];

/** The one level of keywords with fixed words, such as typ: or format:. */
export const WORD_LEVELS: readonly Level[] = [exact];

/**
 * The candidates a typed value means: those of the first level that
 * finds any, ignoring case and accents. A value with * is a wildcard
 * over the whole name instead, so * alone means every candidate.
 */
export function resolve<T>(
  typed: string,
  candidates: readonly T[],
  spellingsOf: (candidate: T) => readonly string[],
  levels: readonly Level[],
): T[] {
  const query = fold(typed).trim();
  const tried = query.includes("*") ? [wildcard] : levels;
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
