import { defineRead } from "../../../../core/query/public-api/read";
import type { WebsiteFacade } from "../../domain/public-api/website-facade";

/** The list of all pages. */
export const pagesRead = (facade: WebsiteFacade) =>
  defineRead({
    key: ["website", "pages"],
    run: (signal) => facade.pages(signal),
  });

/** The latest revision of a page, or null when it does not exist. */
export const pageRead = (facade: WebsiteFacade, id: string) =>
  defineRead({
    key: ["website", "page", id],
    run: (signal) => facade.page(id, signal),
  });

/** The images uploaded for the pages. */
export const imagesRead = (facade: WebsiteFacade) =>
  defineRead({
    key: ["website", "images"],
    run: (signal) => facade.images(signal),
  });
