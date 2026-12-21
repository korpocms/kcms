import type { ReactElement } from "react";
import { AtomCount } from "../../atoms/count/atom-count.tsx";
import { AtomLink } from "../../atoms/link/atom-link.tsx";
import { item, list } from "./org-navigation-list.css.ts";

/**
 * An entry of a navigation list: its label, where it leads, and whether
 * it is the page shown now. badge is a count shown inside it, such as
 * open items, hidden while it is 0; badgeLabel is then the link's name
 * for assistive technology, such as "Registrierungen, 3 offen".
 */
export type NavigationListItem = {
  readonly label: string;
  readonly href: string;
  readonly isCurrent: boolean;
  readonly badge?: number;
  readonly badgeLabel?: string;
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
            accessibleLabel={showsBadge(entry) ? entry.badgeLabel : undefined}
            trailing={
              showsBadge(entry) && <AtomCount count={entry.badge ?? 0} />
            }
          />
        </li>
      ))}
    </ul>
  );
}

function showsBadge(entry: NavigationListItem): boolean {
  return entry.badge !== undefined && entry.badge > 0;
}
