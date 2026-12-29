import {
  type NavigationEntry,
  type NavigationProblem,
  navigationProblems,
  type PageSummary,
} from "../../domain/public-api/website-facade";
import type { NavigationRow } from "../views/navigation-view";

/** An entry being edited; its ID stays with it while it moves. */
export type DraftEntry = NavigationEntry & { readonly id: string };

/** The entries with one of them at another index. */
export function movedEntry(
  entries: readonly DraftEntry[],
  id: string,
  to: number,
): readonly DraftEntry[] {
  const entry = entries.find((candidate) => candidate.id === id);
  if (entry === undefined) {
    return entries;
  }
  const others = entries.filter((candidate) => candidate.id !== id);
  return [...others.slice(0, to), entry, ...others.slice(to)];
}

/**
 * The rows of the editor. Once checked, each shows what is wrong with it,
 * and always what the backend refused.
 */
export function navigationRows(
  entries: readonly DraftEntry[],
  pages: readonly PageSummary[],
  checked: boolean,
  refused: readonly NavigationProblem[],
): readonly NavigationRow[] {
  const problems = [
    ...(checked ? navigationProblems(entries) : []),
    ...refused,
  ];
  return entries.map(({ id, label, target }, index) => {
    const error = (field: NavigationProblem["field"]) =>
      problems.some(
        (problem) => problem.index === index && problem.field === field,
      )
        ? "invalid"
        : "none";
    return {
      id,
      label,
      labelError: error("label"),
      target: ((): NavigationRow["target"] => {
        if (target.kind === "external") {
          return {
            kind: "external",
            url: target.url,
            urlError: error("target"),
          };
        }
        const page = pages.find((entry) => entry.id === target.pageId);
        return page === undefined
          ? { kind: "missing" }
          : {
              kind: page.publishedRevision === null ? "draft" : "published",
              title: page.title,
              address: page.isHomepage ? "/" : `/${page.slug}`,
            };
      })(),
    };
  });
}
