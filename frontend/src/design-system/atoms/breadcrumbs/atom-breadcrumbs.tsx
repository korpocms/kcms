import { createElement, type ReactElement } from "react";
import { Breadcrumb, Breadcrumbs, Link } from "react-aria-components";
import { glyphs } from "../../icons/glyphs.ts";
import { crumb, link, list, separator } from "./atom-breadcrumbs.css.ts";

/**
 * A step of a breadcrumb trail: its label and where it leads.
 */
export type BreadcrumbsItem = {
  readonly label: string;
  readonly href: string;
};

/**
 * The path from the top of the app to the page shown now, as links. The
 * last item is the current page: it is marked as such and leads nowhere.
 * The label names the trail for assistive technology.
 */
export function AtomBreadcrumbs(props: {
  label: string;
  items: readonly BreadcrumbsItem[];
}): ReactElement {
  return (
    <Breadcrumbs className={list} aria-label={props.label}>
      {props.items.map((item) => (
        <Breadcrumb key={item.href} id={item.href} className={crumb}>
          {({ isCurrent }) => (
            <>
              <Link className={link} href={item.href}>
                {item.label}
              </Link>
              {!isCurrent && (
                // The 24 × 24 grid and the round strokes of width 2
                // belong to the drawings of the glyphs.
                <svg
                  className={separator}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  focusable="false"
                  aria-hidden="true"
                >
                  {glyphs.chevronRight.nodes.map(([element, attributes]) =>
                    createElement(element, {
                      key: JSON.stringify(attributes),
                      ...attributes,
                    }),
                  )}
                </svg>
              )}
            </>
          )}
        </Breadcrumb>
      ))}
    </Breadcrumbs>
  );
}
