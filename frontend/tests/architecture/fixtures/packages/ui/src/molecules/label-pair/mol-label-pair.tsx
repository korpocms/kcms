import type { ReactElement } from "react";
import { AtomBadge } from "../../atoms/badge/atom-badge.tsx";
import { AtomText } from "../../atoms/text/atom-text";

export function MolLabelPair(props: {
  label: string;
  value: string;
}): ReactElement {
  return (
    // Allowed: structural elements that arrange atoms.
    <div>
      <ul>
        <li>
          <AtomText />
          <AtomBadge text={props.value} />
        </li>
      </ul>
      {/* Forbidden: elements that an atom wraps. */}
      <span>{props.label}</span>
      <img alt="" />
    </div>
  );
}
