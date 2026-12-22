import type { ReactElement } from "react";
import { AtomBadge } from "../../atoms/badge/atom-badge.tsx";
import { AtomChip } from "../../atoms/chip/atom-chip.tsx";
import type { ChipToneRole } from "../../atoms/chip/roles/chip-tone-role.ts";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { entries, legend } from "./mol-legend.css.ts";

/**
 * One entry of a legend: a chip drawn the way it is meant, with the
 * text that explains it as its label.
 */
export type LegendEntry = {
  readonly label: string;
  readonly tone: ChipToneRole;
  readonly isStruck?: boolean;
  readonly isMuted?: boolean;
};

/**
 * What the marks of a list or calendar mean: chips as they appear there,
 * and badges, such as abbreviations, after them.
 */
export function MolLegend(props: {
  label: string;
  entries: readonly LegendEntry[];
  badges?: readonly string[];
}): ReactElement {
  return (
    <div className={legend}>
      <AtomText text={props.label} font="eyebrow" color="muted" />
      <ul className={entries} aria-label={props.label}>
        {props.entries.map((entry) => (
          <li key={entry.label}>
            <AtomChip
              label={entry.label}
              tone={entry.tone}
              isStruck={entry.isStruck}
              isMuted={entry.isMuted}
            />
          </li>
        ))}
        {props.badges?.map((badge) => (
          <li key={badge}>
            <AtomBadge label={badge} />
          </li>
        ))}
      </ul>
    </div>
  );
}
