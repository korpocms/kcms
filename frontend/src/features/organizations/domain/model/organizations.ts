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
