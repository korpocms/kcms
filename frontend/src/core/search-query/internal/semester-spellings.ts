import { fold } from "./fold";

/** Spellings of one semester type, folded. */
const TYPES = [
  ["ws", "wise", "winter", "wintersemester"],
  ["ss", "sose", "sommer", "sommersemester"],
];

/**
 * The other ways to write a semester's name (PRD 011), as more text a
 * search for it may match: every spelling of its type, such as Winter for
 * WS, and its year pair in short and in full, such as 17/18 and 2017/2018
 * for 2017/18. So "Winter 18" matches both WS 2017/18 and WS 2018/19.
 */
export function semesterSpellings(name: string): string {
  const words = fold(name).split(/\s+/u);
  const types = TYPES.filter((spellings) =>
    words.some((word) => spellings.includes(word)),
  ).flat();
  const pairs = [...name.matchAll(/(\d{4}|\d{2})\/(\d{4}|\d{2})/gu)].flatMap(
    ([, start = "", end = ""]) => {
      const first = fullYear(start);
      const second = String(first + 1);
      return [second, second.slice(2)].includes(end)
        ? [`${String(first).slice(2)}/${second.slice(2)}`, `${first}/${second}`]
        : [];
    },
  );
  return [...types, ...pairs].join(" ");
}

// ponytail: fixed pivot without a clock, as in the backend's
// SemesterSpellings; two-digit years from 70 on read as 19xx, move it
// before 2070.
function fullYear(year: string): number {
  const number = Number(year);
  if (year.length === 4) {
    return number;
  }
  return number < 70 ? 2000 + number : 1900 + number;
}
