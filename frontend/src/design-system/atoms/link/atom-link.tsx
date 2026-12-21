import type { ReactElement } from "react";
import { Link } from "react-aria-components";
import { base, roles } from "./atom-link.css.ts";
import type { LinkRole } from "./roles/link-role.ts";

/**
 * A link to another page. The current page's link in a navigation tells
 * assistive technology that it is the current page and is highlighted.
 */
export function AtomLink(props: {
  label: string;
  href: string;
  appearance?: LinkRole;
  isCurrent?: boolean;
}): ReactElement {
  return (
    <Link
      className={`${base} ${roles[props.appearance ?? "inline"]}`}
      href={props.href}
      aria-current={props.isCurrent === true ? "page" : undefined}
    >
      {props.label}
    </Link>
  );
}
