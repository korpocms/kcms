import type { ReactElement } from "react";
import { AtomAvatar } from "../../atoms/avatar/atom-avatar.tsx";
import { AtomMenu, type MenuAction } from "../../atoms/menu/atom-menu.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { lines } from "./mol-account-menu.css.ts";

/**
 * The signed-in person as a menu button as wide as its container: their
 * picture, or initials without pictureUrl, their name, and detail, such
 * as a nickname, below it. The button opens the groups of actions, such
 * as the profile and the logout; label names the menu.
 */
export function MolAccountMenu(props: {
  name: string;
  detail?: string;
  pictureUrl?: string;
  label: string;
  groups: readonly (readonly MenuAction[])[];
}): ReactElement {
  return (
    <AtomMenu
      label={props.label}
      groups={props.groups}
      appearance="block"
      trigger={
        <>
          <AtomAvatar
            name={props.name}
            pictureUrl={props.pictureUrl}
            size="s"
          />
          <div className={lines}>
            <AtomText text={props.name} font="label" />
            {props.detail === undefined ? null : (
              <AtomText text={props.detail} font="body-small" color="muted" />
            )}
          </div>
        </>
      }
    />
  );
}
