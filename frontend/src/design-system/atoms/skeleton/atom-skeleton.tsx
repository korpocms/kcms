import type { ReactElement } from "react";
import { hiddenLabel, shapes, skeleton } from "./atom-skeleton.css.ts";
import type { SkeletonShapeRole } from "./roles/skeleton-shape-role.ts";

/**
 * A placeholder in the shape of content that is still loading, so the
 * layout does not jump once it arrives. It pulses unless the reader
 * prefers reduced motion. Without a label it is hidden from assistive
 * technology; with one, such as in a place that must not be empty for
 * it, like the heading cell of a table row, it reads the label.
 */
export function AtomSkeleton(props: {
  shape: SkeletonShapeRole;
  label?: string;
}): ReactElement {
  const className = `${skeleton} ${shapes[props.shape]}`;
  return props.label === undefined ? (
    <span className={className} aria-hidden="true" />
  ) : (
    <span className={className}>
      <span className={hiddenLabel}>{props.label}</span>
    </span>
  );
}
