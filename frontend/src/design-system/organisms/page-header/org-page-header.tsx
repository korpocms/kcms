import type { ReactElement, ReactNode } from "react";
import {
  AtomBreadcrumbs,
  type BreadcrumbsItem,
} from "../../atoms/breadcrumbs/atom-breadcrumbs.tsx";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import {
  actions,
  header,
  heading,
  headingBesideControls,
  row,
  subtitle,
} from "./org-page-header.css.ts";

/** Separates the description from its highlight. */
const SEPARATOR = "·";

/**
 * An action of a page header: its label and what it does.
 */
export type PageHeaderAction = {
  readonly label: string;
  readonly onPress: () => void;
};

/**
 * The top of a page: optionally the breadcrumb trail to it, its title as
 * the page's only first-level heading, a short description, and its
 * actions at the end of the row. The primary action is the one main
 * action of the page; secondary actions come before it. Labels must be
 * unique among the actions. controls, such as a view switch, sit at the
 * end of the row before the actions. highlight, such as the month in
 * view, follows the description in stronger type.
 */
export function OrgPageHeader(props: {
  title: string;
  description?: string;
  highlight?: string;
  breadcrumbs?: { label: string; items: readonly BreadcrumbsItem[] };
  primaryAction?: PageHeaderAction;
  secondaryActions?: readonly PageHeaderAction[];
  controls?: ReactNode;
}): ReactElement {
  const secondaryActions = props.secondaryActions ?? [];
  return (
    <div className={header}>
      {props.breadcrumbs !== undefined && (
        <AtomBreadcrumbs
          label={props.breadcrumbs.label}
          items={props.breadcrumbs.items}
        />
      )}
      <div className={row}>
        <div
          className={`${heading} ${props.controls === undefined ? "" : headingBesideControls}`}
        >
          <AtomText text={props.title} font="heading" element="h1" />
          {props.highlight === undefined && props.description !== undefined && (
            <AtomText
              text={props.description}
              font="body"
              color="muted"
              element="p"
            />
          )}
          {props.highlight !== undefined && (
            <div className={subtitle}>
              {props.description !== undefined && (
                <>
                  <AtomText
                    text={props.description}
                    font="body"
                    color="muted"
                    element="span"
                  />
                  <AtomText
                    text={SEPARATOR}
                    font="body"
                    color="muted"
                    element="span"
                  />
                </>
              )}
              <AtomText
                text={props.highlight}
                font="label"
                color="primary"
                element="span"
              />
            </div>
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
