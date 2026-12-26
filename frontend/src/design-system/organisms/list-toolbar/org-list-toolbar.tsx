import type { ReactElement } from "react";
import {
  OrgSearchFilter,
  type SearchFilterProps,
} from "../search-filter/org-search-filter.tsx";
import { bar } from "./org-list-toolbar.css.ts";

/**
 * The toolbar of a list page, below its header: the page's search and
 * filter, as OrgSearchFilter takes them. It sticks below the top of the
 * page while the list scrolls, so search and filter stay in reach like
 * part of the navigation, and a line sets it apart from the list.
 */
export function OrgListToolbar(props: SearchFilterProps): ReactElement {
  return (
    <div className={bar}>
      <OrgSearchFilter {...props} />
    </div>
  );
}
