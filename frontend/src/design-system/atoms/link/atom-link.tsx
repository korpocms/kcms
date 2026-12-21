import type { ReactElement, ReactNode } from "react";
import { Link } from "react-aria-components";
import { base, roles } from "./atom-link.css.ts";
import type { LinkRole } from "./roles/link-role.ts";

/**
 * A link to another page. The current page's link in a navigation tells
 * assistive technology that it is the current page and is highlighted.
 * accessibleLabel replaces the name assistive technology reads; it must
 * contain the visible label. trailing, such as a badge, sits inside the
 * link after the label.
 */
export function AtomLink(props: {
  label: string;
  href: string;
  appearance?: LinkRole;
  isCurrent?: boolean;
  accessibleLabel?: string;
  trailing?: ReactNode;
}): ReactElement {
  return (
    <Link
      className={`${base} ${roles[props.appearance ?? "inline"]}`}
      href={props.href}
      aria-current={props.isCurrent === true ? "page" : undefined}
      aria-label={props.accessibleLabel}
    >
      {props.label}
      {/* Keeps the visible text "Registrierungen 3" part of the accessible name. */}
      {props.trailing ? " " : null}
      {props.trailing}
    </Link>
  );
}
