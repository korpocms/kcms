import type {
  BandPartEntry,
  ColourChoiceEntry,
  ColourRefEntry,
  ColoursEntry,
} from "../../domain/public-api/organizations-facade";
import type {
  ColourChange,
  ColourForm,
  ColourPreview,
  ColourProblems,
  PercussionMode,
} from "../views/manage-view";

/** The fewest and the most stripes colours have (PRD 015). */
const FEWEST_STRIPES = 2;
const MOST_STRIPES = 4;

/** The kinds of Perkussion the editor offers. */
const PERCUSSION_MODES: readonly PercussionMode[] = ["none", "same", "split"];

/** No colour is chosen yet. */
const UNCHOSEN = "";

/** The colours of an organization without colours, ready for two stripes. */
export const EMPTY_COLOUR_FORM: ColourForm = {
  hasColours: false,
  stripeIds: [UNCHOSEN, UNCHOSEN],
  groundId: UNCHOSEN,
  percussion: "none",
  percussionTopId: UNCHOSEN,
  percussionBottomId: UNCHOSEN,
};

/** The editor's colours filled with the organization's colours. */
export function colourFormOf(colours: ColoursEntry | null): ColourForm {
  if (colours === null) {
    return EMPTY_COLOUR_FORM;
  }
  const top = colours.percussionTop;
  const bottom = colours.percussionBottom;
  return {
    hasColours: true,
    stripeIds: colours.stripes.map((stripe) => stripe.id),
    groundId: colours.ground?.id ?? UNCHOSEN,
    percussion: percussionModeOf(top, bottom),
    percussionTopId: top?.id ?? UNCHOSEN,
    percussionBottomId: bottom?.id ?? UNCHOSEN,
  };
}

function percussionModeOf(
  top: ColourRefEntry | null,
  bottom: ColourRefEntry | null,
): PercussionMode {
  if (top === null || bottom === null) {
    return "none";
  }
  return top.id === bottom.id ? "same" : "split";
}

/**
 * The colours after a change in the editor. A stripe is added below the
 * others and the bottom one removed, within two to four stripes; the
 * bottom colour of a Perkussion that becomes split starts as its top.
 */
export function changeColourForm(
  form: ColourForm,
  change: ColourChange,
): ColourForm {
  switch (change.kind) {
    case "has-colours":
      return { ...form, hasColours: change.hasColours };
    case "stripe":
      return {
        ...form,
        stripeIds: form.stripeIds.map((id, index) =>
          index === change.index ? change.id : id,
        ),
      };
    case "add-stripe":
      return form.stripeIds.length >= MOST_STRIPES
        ? form
        : { ...form, stripeIds: [...form.stripeIds, UNCHOSEN] };
    case "remove-stripe":
      return form.stripeIds.length <= FEWEST_STRIPES
        ? form
        : { ...form, stripeIds: form.stripeIds.slice(0, -1) };
    case "ground":
      return { ...form, groundId: change.id };
    case "percussion": {
      // A kind the editor does not offer keeps the current one.
      const mode =
        PERCUSSION_MODES.find((known) => known === change.mode) ??
        form.percussion;
      return {
        ...form,
        percussion: mode,
        percussionBottomId:
          mode === "split" && form.percussionBottomId === UNCHOSEN
            ? form.percussionTopId
            : form.percussionBottomId,
      };
    }
    case "percussion-top":
      return { ...form, percussionTopId: change.id };
    case "percussion-bottom":
      return { ...form, percussionBottomId: change.id };
  }
}

/** The problems a change clears: those of the colour it chooses. */
export function clearColourProblem(
  problems: ColourProblems,
  change: ColourChange,
): ColourProblems {
  switch (change.kind) {
    case "stripe":
      return {
        ...problems,
        stripes: problems.stripes.map((problem, index) =>
          index === change.index ? "none" : problem,
        ),
      };
    case "add-stripe":
      return { ...problems, stripes: [...problems.stripes, "none"] };
    case "remove-stripe":
      return { ...problems, stripes: problems.stripes.slice(0, -1) };
    case "percussion-top":
      return { ...problems, percussionTop: "none" };
    case "percussion-bottom":
      return { ...problems, percussionBottom: "none" };
    case "has-colours":
    case "ground":
    case "percussion":
      return problems;
  }
}

/** The editor's colours without any problem. */
export function noColourProblems(form: ColourForm): ColourProblems {
  return {
    stripes: form.stripeIds.map(() => "none"),
    percussionTop: "none",
    percussionBottom: "none",
  };
}

/**
 * What is wrong with the colours before they are sent: a stripe or a
 * colour of the Perkussion that is not chosen. Without colours nothing is.
 */
export function colourProblems(form: ColourForm): ColourProblems {
  if (!form.hasColours) {
    return noColourProblems(form);
  }
  const missing = (id: string) => (id === UNCHOSEN ? "missing" : "none");
  return {
    stripes: form.stripeIds.map(missing),
    percussionTop:
      form.percussion === "none" ? "none" : missing(form.percussionTopId),
    percussionBottom:
      form.percussion === "split" ? missing(form.percussionBottomId) : "none",
  };
}

/** Whether the colours have any problem. */
export function hasColourProblems(problems: ColourProblems): boolean {
  return (
    problems.stripes.some((problem) => problem !== "none") ||
    problems.percussionTop !== "none" ||
    problems.percussionBottom !== "none"
  );
}

/**
 * The colours to save from an editor without problems, null without
 * colours. One colour of the Perkussion stands at both ends.
 */
export function colourChoiceOfForm(form: ColourForm): ColourChoiceEntry | null {
  if (!form.hasColours) {
    return null;
  }
  const top = form.percussion === "none" ? null : form.percussionTopId;
  return {
    stripeIds: form.stripeIds,
    groundId: form.groundId === UNCHOSEN ? null : form.groundId,
    percussionTopId: top,
    percussionBottomId:
      form.percussion === "split" ? form.percussionBottomId : top,
  };
}

/**
 * The live preview of the colours: none without colours, incomplete
 * while a colour is not chosen or not in the palette, otherwise the band
 * and its text.
 */
export function colourPreview(
  form: ColourForm,
  palette: readonly ColourRefEntry[],
  draw: {
    readonly band: (colours: ColoursEntry) => readonly BandPartEntry[];
    readonly colourText: (colours: ColoursEntry) => string;
  },
): ColourPreview {
  const choice = colourChoiceOfForm(form);
  if (choice === null) {
    return { kind: "none" };
  }
  const byId = new Map(palette.map((colour) => [colour.id, colour]));
  const stripes = choice.stripeIds.map((id) => byId.get(id));
  const optional = (id: string | null) =>
    id === null ? null : (byId.get(id) ?? undefined);
  const ground = optional(choice.groundId);
  const top = optional(choice.percussionTopId);
  const bottom = optional(choice.percussionBottomId);
  if (
    stripes.some((stripe) => stripe === undefined) ||
    ground === undefined ||
    top === undefined ||
    bottom === undefined
  ) {
    return { kind: "incomplete" };
  }
  const colours: ColoursEntry = {
    stripes: stripes.filter((stripe) => stripe !== undefined),
    ground,
    percussionTop: top,
    percussionBottom: bottom,
  };
  return {
    kind: "band",
    parts: draw.band(colours),
    text: draw.colourText(colours),
  };
}
