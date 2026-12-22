import type { ReactElement, ReactNode } from "react";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { list, row, term, value } from "./org-description-list.css.ts";

/**
 * One term of a description list and its value.
 */
export type DescriptionListRow = {
  readonly label: string;
  /**
   * Any content of the design system, such as a text, a code block, or a
   * button. Several parts, given as a fragment, stack below each other.
   */
  readonly value: ReactNode;
};

/**
 * Terms with their values, compact and without a card or title, such as
 * the details of a record inside the expanded row of a table. Terms are
 * muted; term and value stand side by side once the list is wider than a
 * narrow column, and stacked below that.
 */
export function OrgDescriptionList(props: {
  rows: readonly DescriptionListRow[];
}): ReactElement {
  return (
    <dl className={list}>
      {props.rows.map((entry) => (
        <div key={entry.label} className={row}>
          <dt className={term}>
            <AtomText text={entry.label} font="body" color="muted" />
          </dt>
          <dd className={value}>{entry.value}</dd>
        </div>
      ))}
    </dl>
  );
}
