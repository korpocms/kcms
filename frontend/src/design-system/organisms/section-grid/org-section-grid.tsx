import type { ReactElement, ReactNode } from "react";
import { AtomLink } from "../../atoms/link/atom-link.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import {
  card,
  content,
  grid,
  header,
  headerEnd,
} from "./org-section-grid.css.ts";

/**
 * A card of a section grid: its title, its content, and in the title row
 * optional controls, such as a filter, and showAll, a link to all of
 * what the card shows only the first of, such as a page or a panel.
 * Its accessibleLabel must contain its label and name the card, such as
 * "Alle anzeigen: Nächste Termine", as every card has one.
 */
export type SectionGridCard = {
  readonly id: string;
  readonly title: string;
  readonly content: ReactNode;
  readonly controls?: ReactNode;
  readonly showAll?: {
    readonly label: string;
    readonly accessibleLabel: string;
    readonly href: string;
  };
};

/**
 * Cards side by side, in as many columns as fit and in the order given,
 * such as the parts of a start page. They fill the page: cards in a row
 * share its width, the last row's too, and are as tall as the tallest of
 * them; beside the sidebar the rows also share the page's height. On a
 * phone they stack at their own heights.
 */
export function OrgSectionGrid(props: {
  cards: readonly SectionGridCard[];
}): ReactElement {
  return (
    <div className={grid}>
      {props.cards.map((section) => (
        <section key={section.id} className={card}>
          <div className={header}>
            <AtomText text={section.title} font="title" element="h2" />
            <div className={headerEnd}>
              {section.controls}
              {section.showAll !== undefined && (
                <AtomLink
                  label={section.showAll.label}
                  accessibleLabel={section.showAll.accessibleLabel}
                  href={section.showAll.href}
                />
              )}
            </div>
          </div>
          <div className={content}>{section.content}</div>
        </section>
      ))}
    </div>
  );
}
