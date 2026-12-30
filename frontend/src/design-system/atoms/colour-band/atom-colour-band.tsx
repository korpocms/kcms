import type { ReactElement } from "react";
import { hatching, missing, outline, sizes } from "./atom-colour-band.css.ts";
import type { ColourBandSizeRole } from "./roles/colour-band-size-role.ts";

/**
 * One stripe of a colour band: its height in units of the band and its
 * colour as a CSS colour, such as "#1B7A3E". Without a colour the stripe
 * is drawn hatched.
 */
export type BandSegment = {
  readonly units: number;
  readonly colour: string | null;
};

// The band is 2.2 times as high as it is wide (atom-colour-band.css.ts).
const WIDTH_PER_HEIGHT = 5 / 11;

// The distance between the lines of a hatching, in units of the band.
const HATCHING_GAP = 2;

/**
 * A colour band: stripes stacked from top to bottom, each as high as its
 * share of the units. The band has the same height at every size, so a
 * band of more units draws each unit smaller. A stripe without a colour
 * is hatched. The label names the colours for assistive technology.
 */
export function AtomColourBand(props: {
  segments: readonly BandSegment[];
  label: string;
  size: ColourBandSizeRole;
}): ReactElement {
  const height = props.segments.reduce((sum, part) => sum + part.units, 0);
  const width = height * WIDTH_PER_HEIGHT;
  let top = 0;
  const stripes = props.segments.map((segment, index) => {
    const y = top;
    top += segment.units;
    const key = `${index}-${segment.colour ?? "missing"}`;
    if (segment.colour !== null) {
      return (
        <rect
          key={key}
          y={y}
          width={width}
          height={segment.units}
          fill={segment.colour}
        />
      );
    }
    return (
      <svg
        key={key}
        y={y}
        width={width}
        height={segment.units}
        viewBox={`0 0 ${width} ${segment.units}`}
        aria-hidden="true"
      >
        <rect className={missing} width={width} height={segment.units} />
        <path
          className={hatching}
          d={hatchingPath(width, segment.units)}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    );
  });
  return (
    <svg
      className={sizes[props.size]}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={props.label}
    >
      {stripes}
      <rect
        className={outline}
        width={width}
        height={height}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

// Lines at 45 degrees across a stripe, rising to the right; the stripe's
// own viewport cuts them off at its edges.
function hatchingPath(width: number, height: number): string {
  const lines: string[] = [];
  for (let x = -height; x < width; x += HATCHING_GAP) {
    lines.push(`M${x} ${height}L${x + height} 0`);
  }
  return lines.join("");
}
