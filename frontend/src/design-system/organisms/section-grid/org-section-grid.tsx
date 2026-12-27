import type { ReactElement, ReactNode } from "react";
import { card, grid } from "./org-section-grid.css.ts";

/**
 * Flat sections side by side, each in a card of its own, in as many
 * columns as fit and in the order given, such as the parts of a start
 * page. Each section brings its own heading.
 */
export function OrgSectionGrid(props: {
  sections: readonly { readonly id: string; readonly content: ReactNode }[];
}): ReactElement {
  return (
    <div className={grid}>
      {props.sections.map((section) => (
        <div key={section.id} className={card}>
          {section.content}
        </div>
      ))}
    </div>
  );
}
