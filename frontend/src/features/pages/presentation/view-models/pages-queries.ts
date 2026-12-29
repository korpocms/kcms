import { defineRead } from "../../../../core/query/public-api/read";
import type { PagesFacade } from "../../domain/public-api/pages-facade";

/** The list of all pages. */
export const pagesRead = (facade: PagesFacade) =>
  defineRead({
    key: ["pages", "list"],
    run: (signal) => facade.pages(signal),
  });

/** The latest revision of a page, or null when it does not exist. */
export const pageRead = (facade: PagesFacade, id: string) =>
  defineRead({
    key: ["pages", "page", id],
    run: (signal) => facade.page(id, signal),
  });
