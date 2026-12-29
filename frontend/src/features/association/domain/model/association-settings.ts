import type { RequestFailure } from "../../../../core/result/public-api/request-result";

/**
 * The colour themes an installation can choose from, in the order in
 * which they are offered.
 */
export const ASSOCIATION_THEMES = [
  "violet",
  "darkred",
  "pink",
  "lightgreen",
  "green",
  "blue",
  "lightblue",
  "graphite",
] as const;

/**
 * The colour theme of the installation, which every page shows.
 */
export type AssociationTheme = (typeof ASSOCIATION_THEMES)[number];

/**
 * The general settings of the association: its name, which mails carry
 * as their sender, the addresses under which members reach KCMS, and its
 * colour theme. The first address is the main address, which links in
 * mails use. With them comes the favicon that browsers show for KCMS.
 */
export type AssociationSettings = {
  /** The name, or null while none is set. */
  readonly name: string | null;
  readonly addresses: readonly string[];
  /** The version of the favicon, or null while none is set. */
  readonly favicon: string | null;
  readonly theme: AssociationTheme;
};

/**
 * The settings to save. An empty name removes it; an empty list of
 * addresses accepts every address a request is sent to again.
 */
export type AssociationSettingsDraft = {
  readonly name: string;
  readonly addresses: readonly string[];
  readonly theme: AssociationTheme;
};

/**
 * A value of the settings the API refused: the name, one address by its
 * index in the list, the list as a whole, or the settings as a whole.
 */
export type AssociationSettingsProblem =
  | { readonly kind: "name" }
  | { readonly kind: "address"; readonly index: number }
  | { readonly kind: "addresses" }
  | { readonly kind: "settings" };

/**
 * How saving ended: saved, refused with the refused values, or failed.
 */
export type AssociationSaveOutcome =
  | { readonly kind: "saved"; readonly settings: AssociationSettings }
  | {
      readonly kind: "rejected";
      readonly problems: readonly AssociationSettingsProblem[];
    }
  | RequestFailure;

/**
 * How uploading a favicon ended: saved, or not sent because the browser
 * cannot read the file as an image.
 */
export type FaviconUploadOutcome =
  | { readonly kind: "saved"; readonly settings: AssociationSettings }
  | { readonly kind: "unreadable" }
  | RequestFailure;
