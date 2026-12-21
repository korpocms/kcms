import type { ReactElement } from "react";
import { AtomLink } from "../../atoms/link/atom-link.tsx";
import { item, list } from "./org-navigation-list.css.ts";

/**
 * An entry of a navigation list: its label, where it leads, and whether
 * it is the page shown now.
 */
export type NavigationListItem = {
  readonly label: string;
  readonly href: string;
  readonly isCurrent: boolean;
};

/**
 * The links to the areas of an app: one below the other in a sidebar,
 * in a row that wraps when wider. The list is named by its label for
 * assistive technology; the entry of the page shown now is marked as
 * current.
 */
export function OrgNavigationList(props: {
  label: string;
  items: readonly NavigationListItem[];
}): ReactElement {
  return (
    <ul className={list} aria-label={props.label}>
      {props.items.map((entry) => (
        <li key={entry.href} className={item}>
          <AtomLink
            label={entry.label}
            href={entry.href}
            appearance="navigation"
            isCurrent={entry.isCurrent}
          />
        </li>
      ))}
    </ul>
  );
}
