import type { ReactElement } from "react";
import type { PlotColorRole } from "../plot/roles/plot-color-role.ts";
import { colors, fills, hatching, outline, shapes } from "./atom-swatch.css.ts";
import type { SwatchPatternRole } from "./roles/swatch-pattern-role.ts";
import type { SwatchShapeRole } from "./roles/swatch-shape-role.ts";

// The lines of the hatching, at 45 degrees across a square of 16 units.
const HATCHING = "M-12 16L4 0M-6 16L10 0M0 16L16 0M6 16L22 0M12 16L28 0";

/**
 * A colour given as a CSS colour, such as "#1B7A3E", for a colour that
 * is data rather than part of the theme, such as a colour of a palette.
 */
export type SwatchCssColor = { readonly css: string };

/**
 * The key to a series of a chart: its colour in the shape of its mark,
 * placed beside the series' name in a legend or a list, hatched when its
 * mark is hatched. It only repeats what the name says, so assistive
 * technology skips it. A CSS colour is drawn solid with an outline, so a
 * white one shows on a white surface.
 */
export function AtomSwatch(props: {
  color: PlotColorRole | SwatchCssColor;
  shape: SwatchShapeRole;
  pattern?: SwatchPatternRole;
}): ReactElement {
  if (typeof props.color !== "string") {
    return (
      <svg
        className={shapes[props.shape]}
        viewBox="0 0 16 16"
        aria-hidden="true"
      >
        <rect fill={props.color.css} width="16" height="16" />
        <rect
          className={outline}
          width="16"
          height="16"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    );
  }
  if (props.pattern === "hatched") {
    return (
      <svg
        className={shapes[props.shape]}
        viewBox="0 0 16 16"
        aria-hidden="true"
      >
        <rect className={fills[props.color]} width="16" height="16" />
        <path className={hatching} d={HATCHING} />
      </svg>
    );
  }
  return (
    <span
      className={`${shapes[props.shape]} ${colors[props.color]}`}
      aria-hidden="true"
    />
  );
}
