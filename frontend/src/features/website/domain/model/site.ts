import type { RequestFailure } from "../../../../core/result/public-api/request-result";

/** Where an entry of the navigation leads. */
export type NavigationTarget =
  | { readonly kind: "page"; readonly pageId: string }
  | { readonly kind: "external"; readonly url: string };

/**
 * An entry of the navigation in the header of every public page. Visitors
 * see an entry to a page only while the page is published.
 */
export type NavigationEntry = {
  readonly label: string;
  readonly target: NavigationTarget;
};

/** The settings of the whole public site. */
export type SiteSettings = {
  /** The page at "/", null until one is chosen. */
  readonly homepageId: string | null;
  /** Who gets the messages of the contact form, null while nobody does. */
  readonly contactEmail: string | null;
};

/** The part of an entry that cannot be saved. */
export type NavigationProblem = {
  readonly index: number;
  readonly field: "label" | "target";
};

export type SaveNavigationOutcome =
  | { readonly kind: "saved" }
  | {
      readonly kind: "rejected";
      readonly problems: readonly NavigationProblem[];
    }
  /** A page was deleted in the meantime; nothing was saved. */
  | { readonly kind: "unknownPage" }
  | RequestFailure;

export type SaveSettingsOutcome =
  | { readonly kind: "saved" }
  | {
      readonly kind: "rejected";
      readonly fields: readonly ("homepage" | "contactEmail")[];
    }
  /** The page is deleted or no longer published. */
  | { readonly kind: "homepageNotPublished" }
  | RequestFailure;

/** What moving a page to another address came to. */
export type ChangeSlugOutcome =
  | { readonly kind: "changed" }
  | { readonly kind: "slugInvalid" }
  | { readonly kind: "slugTaken" }
  | { readonly kind: "slugReserved" }
  | { readonly kind: "unknownPage" }
  | RequestFailure;
