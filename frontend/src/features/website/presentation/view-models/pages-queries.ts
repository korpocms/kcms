import { defineRead } from "../../../../core/query/public-api/read";
import type { WebsiteFacade } from "../../domain/public-api/website-facade";

/** The latest revisions of all pages, such as when the homepage changes. */
export const PAGE_READS = ["website", "page"] as const;

/** The list of all pages. */
export const pagesRead = (facade: WebsiteFacade) =>
  defineRead({
    key: ["website", "pages"],
    run: (signal) => facade.pages(signal),
  });

/** The latest revision of a page, or null when it does not exist. */
export const pageRead = (facade: WebsiteFacade, id: string) =>
  defineRead({
    key: [...PAGE_READS, id],
    run: (signal) => facade.page(id, signal),
  });

/** The images uploaded for the pages. */
export const imagesRead = (facade: WebsiteFacade) =>
  defineRead({
    key: ["website", "images"],
    run: (signal) => facade.images(signal),
  });

/** The entries of the navigation. */
export const navigationRead = (facade: WebsiteFacade) =>
  defineRead({
    key: ["website", "navigation"],
    run: (signal) => facade.navigation(signal),
  });

/** The settings of the public site. */
export const siteSettingsRead = (facade: WebsiteFacade) =>
  defineRead({
    key: ["website", "settings"],
    run: (signal) => facade.settings(signal),
  });
