import type { RequestFailure } from "../../../../core/result/public-api/request-result";

/**
 * A colour of the palette as an organization's colours use it: its name,
 * such as "Grün", the stem of the adjective it forms, such as "golden"
 * for "Gold", whether that adjective takes no ending, as "rosa" does, and
 * the CSS colour it is drawn in, null when none is set.
 */
export type ColourRef = {
  readonly id: string;
  readonly name: string;
  readonly adjective: string;
  readonly invariable: boolean;
  readonly drawing: string | null;
};

/**
 * An organization's colours: two to four stripes from top to bottom, the
 * Grund, and the Perkussion at the top and the bottom. The Perkussion is
 * either set at both ends or at neither; the caller guarantees it, the
 * backend validates it.
 */
export type Colours = {
  readonly stripes: readonly ColourRef[];
  readonly ground: ColourRef | null;
  readonly percussionTop: ColourRef | null;
  readonly percussionBottom: ColourRef | null;
};

/**
 * One part of the drawn band, from top to bottom: its height in units and
 * its drawing colour, null when the colour has none.
 */
export type BandPart = {
  readonly units: number;
  readonly colour: string | null;
};

/** Whether an organization is aktiv, vertagt, aufgelöst, or fusioniert. */
export type OrganizationStatus =
  | "active"
  | "suspended"
  | "dissolved"
  | "merged";

/**
 * An organization as the register lists it, without its contact details:
 * its type, such as "KStV", its Kürzel, its Dachverband with its number
 * there, and its colours, null without colours.
 */
export type OrganizationSummary = {
  readonly id: string;
  readonly slug: string;
  readonly type: string | null;
  readonly name: string;
  readonly abbreviation: string | null;
  readonly city: string;
  readonly umbrella: string | null;
  readonly umbrellaNumber: string | null;
  readonly status: OrganizationStatus;
  readonly colours: Colours | null;
};

/**
 * The day an organization was founded, of which only the year is
 * required: month is null without a known month, day null without a
 * known day.
 */
export type FoundingDate = {
  readonly year: number;
  readonly month: number | null;
  readonly day: number | null;
};

/**
 * Another organization as an organization's page links to it, such as
 * its mother or a daughter.
 */
export type OrganizationLink = {
  readonly id: string;
  readonly slug: string;
  readonly type: string | null;
  readonly name: string;
  readonly city: string;
};

/**
 * How to reach an organization: its address with the Zusatz, which often
 * names the spokesperson of an Ortszirkel, its phone number, and its
 * e-mail address, each null where none is stored.
 */
export type ContactDetails = {
  readonly addressExtra: string | null;
  readonly street: string | null;
  readonly postalCode: string | null;
  readonly locality: string | null;
  readonly phone: string | null;
  readonly email: string | null;
};

/**
 * An organization with everything its page shows: what the register
 * lists, its founding date, website, Wahlspruch, and lyrics with their
 * line breaks, its history, and its contact details, null for a user
 * who may not see them. Texts are null where none is stored; daughters
 * and mergedFrom are ordered by name.
 */
export type Organization = OrganizationSummary & {
  readonly founded: FoundingDate | null;
  readonly website: string | null;
  readonly motto: string | null;
  readonly colourVerse: string | null;
  readonly anthem: string | null;
  readonly foxVerse: string | null;
  readonly mother: OrganizationLink | null;
  readonly mergedInto: OrganizationLink | null;
  readonly daughters: readonly OrganizationLink[];
  readonly mergedFrom: readonly OrganizationLink[];
  readonly contact: ContactDetails | null;
};

/**
 * An organization's colours as they are saved: the IDs of the palette's
 * colours for two to four stripes from top to bottom, the Grund, and the
 * Perkussion, which is set at both ends or at neither.
 */
export type ColourChoice = {
  readonly stripeIds: readonly string[];
  readonly groundId: string | null;
  readonly percussionTopId: string | null;
  readonly percussionBottomId: string | null;
};

/**
 * Every field of an organization as it is saved. The server trims texts
 * and saves an empty optional text as none; mergedIntoId is set only
 * with the status merged. colours is null without colours.
 */
export type OrganizationInput = {
  readonly name: string;
  readonly abbreviation: string | null;
  readonly type: string | null;
  readonly umbrella: string | null;
  readonly umbrellaNumber: string | null;
  readonly city: string;
  readonly contact: ContactDetails;
  readonly website: string | null;
  readonly founded: FoundingDate | null;
  readonly motto: string | null;
  readonly colourVerse: string | null;
  readonly anthem: string | null;
  readonly foxVerse: string | null;
  readonly status: OrganizationStatus;
  readonly motherId: string | null;
  readonly mergedIntoId: string | null;
  readonly colours: ColourChoice | null;
};

/**
 * Why the server refused to save an organization: it, its mother, or
 * the organization it merged into is gone; a colour is not in the
 * palette; the colours have not two to four stripes or a Perkussion at
 * one end only; the founding date does not exist; the organization would
 * be a mother of itself; or it merged into another without the status
 * merged, or into itself.
 */
export type SaveRefusal =
  | "unknown-organization"
  | "unknown-colour"
  | "invalid-colours"
  | "invalid-founding-date"
  | "mother-cycle"
  | "invalid-merged-into";

/** How saving an organization ended: saved, refused, or failed. */
export type SaveOutcome =
  | { readonly kind: "saved"; readonly organization: Organization }
  | { readonly kind: SaveRefusal }
  | RequestFailure;

/**
 * How deleting an organization ended: deleted, refused because it is
 * gone or another organization refers to it as its mother or as the one
 * it merged into, or failed.
 */
export type DeleteOutcome =
  | { readonly kind: "deleted" }
  | { readonly kind: "unknown-organization" | "still-referenced" }
  | RequestFailure;

/**
 * A colour of the palette as its management shows it: a colour as the
 * organizations' colours use it, with the other spellings that mean it,
 * such as "weiss" for "Weiß", by spelling, and how many organizations use
 * it as a stripe, Grund, or Perkussion.
 */
export type PaletteColour = ColourRef & {
  readonly aliases: readonly string[];
  readonly usage: number;
};

/**
 * A colour of the palette as it is saved: its name, its other spellings,
 * the stem of its adjective, whether that adjective takes no ending, and
 * its drawing colour as "#RRGGBB", null while none is set. The server
 * trims the texts and drops empty and repeated spellings.
 */
export type ColourInput = {
  readonly name: string;
  readonly aliases: readonly string[];
  readonly adjective: string;
  readonly invariable: boolean;
  readonly drawing: string | null;
};

/**
 * Why the server refused to save a colour: it is gone; another colour has
 * its name as name or spelling; one of its spellings is its own name or
 * another colour's name or spelling; or its drawing colour is not
 * "#RRGGBB".
 */
export type SaveColourRefusal =
  | "unknown-colour"
  | "name-taken"
  | "alias-taken"
  | "invalid-drawing";

/** How saving a colour ended: saved, refused, or failed. */
export type SaveColourOutcome =
  | { readonly kind: "saved"; readonly colour: PaletteColour }
  | { readonly kind: SaveColourRefusal }
  | RequestFailure;

/**
 * How deleting a colour ended: deleted, refused because it is gone or an
 * organization uses it, or failed.
 */
export type DeleteColourOutcome =
  | { readonly kind: "deleted" }
  | { readonly kind: "unknown-colour" | "in-use" }
  | RequestFailure;
