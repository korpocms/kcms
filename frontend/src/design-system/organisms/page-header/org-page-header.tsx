import type { ReactElement, ReactNode } from "react";
import { AtomBackButton } from "../../atoms/back-button/atom-back-button.tsx";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import {
  actions,
  back,
  header,
  heading,
  headingBesideControls,
  row,
} from "./org-page-header.css.ts";

/**
 * An action of a page header: its label and what it does.
 */
export type PageHeaderAction = {
  readonly label: string;
  readonly onPress: () => void;
};

/**
 * What the top of a page shows; templates take it as their header and
 * draw it, so every page has the same top.
 */
export type PageHeaderProps = {
  readonly title: string;
  readonly description?: string;
  readonly back?: { readonly label: string; readonly onPress: () => void };
  readonly primaryAction?: PageHeaderAction;
  readonly secondaryActions?: readonly PageHeaderAction[];
  readonly controls?: ReactNode;
};

/**
 * The top of a page: a back button to the page it was opened from, such
 * as "‹ Personen" above a profile, on every page reached from another one
 * and on none in the navigation, then its title as
 * the page's only first-level heading, a short description, and its
 * actions at the end of the row. The primary action is the one main
 * action of the page; secondary actions come before it. Labels must be
 * unique among the actions. controls, such as a view switch, sit at the
 * end of the row before the actions.
 */
export function OrgPageHeader(props: PageHeaderProps): ReactElement {
  const secondaryActions = props.secondaryActions ?? [];
  return (
    <div className={header}>
      {props.back !== undefined && (
        <div className={back}>
          <AtomBackButton
            label={props.back.label}
            onPress={props.back.onPress}
          />
        </div>
      )}
      <div className={row}>
        <div
          className={`${heading} ${props.controls === undefined ? "" : headingBesideControls}`}
        >
          <AtomText text={props.title} font="heading" element="h1" />
          {props.description !== undefined && (
            <AtomText
              text={props.description}
              font="body"
              color="muted"
              element="p"
            />
          )}
        </div>
        {(props.primaryAction !== undefined ||
          secondaryActions.length > 0 ||
          props.controls !== undefined) && (
          <div className={actions}>
            {props.controls}
            {secondaryActions.map((action) => (
              <AtomButton
                key={action.label}
                label={action.label}
                onPress={action.onPress}
                appearance="secondary"
              />
            ))}
            {props.primaryAction !== undefined && (
              <AtomButton
                label={props.primaryAction.label}
                onPress={props.primaryAction.onPress}
                appearance="primary"
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
