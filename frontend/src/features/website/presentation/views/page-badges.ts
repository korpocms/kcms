import type { BadgeToneRole } from "../../../../design-system/atoms/badge/roles/badge-tone-role.ts";
import type { websiteMessages } from "../messages/website-messages";

/**
 * What visitors see of a page: nothing yet, its latest revision, or an
 * older one.
 */
export type PageStatus = "draft" | "published" | "changed";

type Badge = { readonly label: string; readonly tone: BadgeToneRole };

/**
 * What a page's badges say: what visitors see of it, and whether it is
 * the homepage.
 */
export function pageBadges(
  status: PageStatus,
  place: "homepage" | "page",
  messages: (typeof websiteMessages)["de-DE"],
): readonly Badge[] {
  const shown = ((): Badge => {
    switch (status) {
      case "draft":
        return { label: messages.status.draft, tone: "neutral" };
      case "published":
        return { label: messages.status.published, tone: "success" };
      case "changed":
        return { label: messages.status.changed, tone: "warning" };
    }
  })();
  switch (place) {
    case "homepage":
      return [shown, { label: messages.status.homepage, tone: "primary" }];
    case "page":
      return [shown];
  }
}
