import type { ReactElement, ReactNode } from "react";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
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
 * optional controls, such as a filter, and showAll, a quiet button that
 * opens all of what the card shows only the first of, such as a page or
 * a panel.
 */
export type SectionGridCard = {
  readonly id: string;
  readonly title: string;
  readonly content: ReactNode;
  readonly controls?: ReactNode;
  readonly showAll?: { readonly label: string; readonly onPress: () => void };
};

/**
 * Cards side by side, in as many columns as fit and in the order given,
 * such as the parts of a start page. Every card is as tall as the
 * tallest, so each shows only a few entries of the same height.
 */
export function OrgSectionGrid(props: {
  cards: readonly SectionGridCard[];
}): ReactElement {
  return (
    <div className={grid}>
      {props.cards.map((section) => (
        <section key={section.id} className={card}>
          <div className={header}>
            <AtomText text={section.title} font="label" element="h2" />
            <div className={headerEnd}>
              {section.controls}
              {section.showAll !== undefined && (
                <AtomButton
                  label={section.showAll.label}
                  appearance="quiet"
                  onPress={section.showAll.onPress}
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
