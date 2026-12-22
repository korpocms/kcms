import type { ReactElement } from "react";
import { AtomCount } from "../../atoms/count/atom-count.tsx";
import { AtomDisclosure } from "../../atoms/disclosure/atom-disclosure.tsx";
import { AtomLink } from "../../atoms/link/atom-link.tsx";
import type { IconGlyph } from "../../icons/icon-glyph.ts";
import { item, list } from "./org-navigation-list.css.ts";

/**
 * An entry of a navigation list: its label, where it leads, and whether
 * it is the page shown now. badge is a count shown inside it, such as
 * open items, hidden while it is 0; badgeLabel is then the link's name
 * for assistive technology, such as "Registrierungen, 3 offen". glyph is
 * an icon drawn before the label, such as the one of an area.
 */
export type NavigationListItem = {
  readonly label: string;
  readonly href: string;
  readonly glyph?: IconGlyph;
  readonly isCurrent: boolean;
  readonly badge?: number;
  readonly badgeLabel?: string;
};

/**
 * An entry that shows or hides the entries of an area, such as its
 * pages. It starts open while one of them is the page shown now. glyph,
 * badge and badgeLabel work as on an entry.
 */
export type NavigationListGroup = {
  readonly label: string;
  readonly glyph?: IconGlyph;
  readonly items: readonly NavigationListItem[];
  readonly badge?: number;
  readonly badgeLabel?: string;
};

/**
 * The links to the areas of an app: one below the other in a sidebar,
 * in a row that wraps when wider. The list is named by its label for
 * assistive technology; the entry of the page shown now is marked as
 * current. A group opens its entries below itself.
 */
export function OrgNavigationList(props: {
  label: string;
  items: readonly (NavigationListItem | NavigationListGroup)[];
}): ReactElement {
  return (
    <ul className={list} aria-label={props.label}>
      {props.items.map((entry) => (
        <li key={entry.label} className={item}>
          {"items" in entry ? group(entry) : link(entry)}
        </li>
      ))}
    </ul>
  );
}

function group(entry: NavigationListGroup): ReactElement {
  return (
    <AtomDisclosure
      label={entry.label}
      glyph={entry.glyph}
      defaultExpanded={entry.items.some((child) => child.isCurrent)}
      accessibleLabel={showsBadge(entry) ? entry.badgeLabel : undefined}
      trailing={showsBadge(entry) && <AtomCount count={entry.badge ?? 0} />}
    >
      <ul className={list} aria-label={entry.label}>
        {entry.items.map((child) => (
          <li key={child.href} className={item}>
            {link(child)}
          </li>
        ))}
      </ul>
    </AtomDisclosure>
  );
}

function link(entry: NavigationListItem): ReactElement {
  return (
    <AtomLink
      label={entry.label}
      href={entry.href}
      appearance="navigation"
      glyph={entry.glyph}
      isCurrent={entry.isCurrent}
      accessibleLabel={showsBadge(entry) ? entry.badgeLabel : undefined}
      trailing={showsBadge(entry) && <AtomCount count={entry.badge ?? 0} />}
    />
  );
}

function showsBadge(entry: {
  readonly badge?: number;
  readonly badgeLabel?: string;
}): boolean {
  return entry.badge !== undefined && entry.badge > 0;
}
