import type { ReactElement, ReactNode } from "react";
import { AtomBadge } from "../../atoms/badge/atom-badge.tsx";
import type { BadgeToneRole } from "../../atoms/badge/roles/badge-tone-role.ts";
import { AtomBackButton } from "../../atoms/back-button/atom-back-button.tsx";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import type { ButtonState } from "../../atoms/button/state/button-state.ts";
import { AtomMenu, type MenuAction } from "../../atoms/menu/atom-menu.tsx";
import { AtomSplitButton } from "../../atoms/split-button/atom-split-button.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { AtomUploadButton } from "../../atoms/upload-button/atom-upload-button.tsx";
import type { UploadAcceptRole } from "../../atoms/upload-button/roles/upload-accept-role.ts";
import {
  actions,
  back,
  header,
  heading,
  headingBesideControls,
  row,
  titleAndCount,
  titleBlock,
  titleLine,
  titleTexts,
} from "./org-page-header.css.ts";
import { OrgTitleLeading, type TitleLeading } from "./org-title-leading.tsx";

/**
 * An action of a page header: a press, the default, an upload that
 * opens the browser's picker and reports the chosen files, such as
 * "Dateien hochladen", or a split button whose main part presses and
 * whose menu holds related actions, such as "Eintrag anlegen" with
 * "Aus Datei importieren". A disabled press stays visible, such as
 * "Auswählen" in an empty folder.
 */
export type PageHeaderAction =
  | {
      readonly kind?: "press";
      readonly label: string;
      readonly onPress: () => void;
      readonly state?: ButtonState;
    }
  | {
      readonly kind: "upload";
      readonly label: string;
      readonly accept?: UploadAcceptRole;
      readonly isMultiple?: boolean;
      readonly onSelect: (files: readonly File[]) => void;
    }
  | {
      readonly kind: "split";
      readonly label: string;
      readonly onPress: () => void;
      readonly menuLabel: string;
      readonly groups: readonly (readonly MenuAction[])[];
      readonly state?: ButtonState;
    };

/**
 * What the top of a page shows; templates take it as their header and
 * draw it, so every page has the same top.
 */
export type PageHeaderProps = {
  readonly title: string;
  readonly leading?: TitleLeading;
  readonly count?: string;
  readonly description?: string;
  readonly badges?: readonly {
    readonly label: string;
    readonly tone: BadgeToneRole;
  }[];
  readonly isTitleStruck?: boolean;
  readonly back?: { readonly label: string; readonly onPress: () => void };
  readonly primaryAction?: PageHeaderAction;
  readonly secondaryActions?: readonly PageHeaderAction[];
  readonly controls?: ReactNode;
  readonly menu?: {
    readonly label: string;
    readonly groups: readonly (readonly MenuAction[])[];
  };
};

/**
 * The top of a page: a back button to the page it was opened from, such
 * as "‹ Personen" above a profile, on every page reached from another one
 * and on none in the navigation, then its title as
 * the page's only first-level heading with its badges, such as a status,
 * a short description, and its actions at the end of the row.
 * isTitleStruck crosses the title out, such as for something called off.
 * leading, such as the date of an event, stands before title and
 * description; count, such as "13 Personen", follows the title, muted.
 * person, such as an OrgProfileHeader on the page of a person, takes the
 * place of title, badges, and description and holds the page's
 * first-level heading itself. The primary action is the one main
 * action of the page; secondary actions come before it. Labels must be
 * unique among the actions. controls, such as a view switch, sit at the
 * end of the row before the actions. menu holds the actions that are
 * rarely needed or destroy, such as "Löschen", behind an ellipsis at the
 * end; its label, such as "Aktionen für Weihnachtskneipe", is for
 * assistive technology.
 */
export function OrgPageHeader(
  props: PageHeaderProps & { readonly person?: ReactNode },
): ReactElement {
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
          {props.person ?? (
            <div className={titleBlock}>
              {props.leading !== undefined && (
                <OrgTitleLeading leading={props.leading} size="page" />
              )}
              <div className={titleTexts}>
                <div className={titleLine}>
                  <div className={titleAndCount}>
                    <AtomText
                      text={props.title}
                      font="heading"
                      element="h1"
                      isStruck={props.isTitleStruck}
                    />
                    {props.count !== undefined && (
                      <AtomText text={props.count} font="body" color="muted" />
                    )}
                  </div>
                  {props.badges?.map((badge) => (
                    <AtomBadge
                      key={badge.label}
                      label={badge.label}
                      tone={badge.tone}
                    />
                  ))}
                </div>
                {props.description !== undefined && (
                  <AtomText
                    text={props.description}
                    font="body"
                    color="muted"
                    element="p"
                  />
                )}
              </div>
            </div>
          )}
        </div>
        {(props.primaryAction !== undefined ||
          secondaryActions.length > 0 ||
          props.controls !== undefined ||
          props.menu !== undefined) && (
          <div className={actions}>
            {props.controls}
            {secondaryActions.map((action) => (
              <HeaderAction
                key={action.label}
                action={action}
                appearance="secondary"
              />
            ))}
            {props.primaryAction !== undefined && (
              <HeaderAction action={props.primaryAction} appearance="primary" />
            )}
            {props.menu !== undefined && (
              <AtomMenu label={props.menu.label} groups={props.menu.groups} />
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function HeaderAction(props: {
  action: PageHeaderAction;
  appearance: "primary" | "secondary";
}): ReactElement {
  const action = props.action;
  switch (action.kind) {
    case undefined:
    case "press":
      return (
        <AtomButton
          label={action.label}
          onPress={action.onPress}
          state={action.state}
          appearance={props.appearance}
        />
      );
    case "upload":
      return (
        <AtomUploadButton
          label={action.label}
          accept={action.accept}
          isMultiple={action.isMultiple}
          onSelect={action.onSelect}
          appearance={props.appearance}
        />
      );
    case "split":
      return (
        <AtomSplitButton
          label={action.label}
          onPress={action.onPress}
          menuLabel={action.menuLabel}
          groups={action.groups}
          state={action.state}
          appearance={props.appearance}
        />
      );
  }
}
