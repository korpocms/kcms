import type { ReactElement, ReactNode } from "react";
import { bar } from "./org-action-bar.css.ts";

/**
 * A raised bar of actions, such as those on the selected records of a
 * page, that label names for assistive technology. It wraps onto more
 * lines where its actions do not fit in one.
 */
export function OrgActionBar(props: {
  label: string;
  children: ReactNode;
}): ReactElement {
  return (
    <fieldset aria-label={props.label} className={bar}>
      {props.children}
    </fieldset>
  );
}
