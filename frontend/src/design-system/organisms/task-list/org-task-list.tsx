import type { ReactElement } from "react";
import { AtomCardButton } from "../../atoms/card-button/atom-card-button.tsx";
import { AtomIcon } from "../../atoms/icon/atom-icon.tsx";
import { AtomLink } from "../../atoms/link/atom-link.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { glyphs } from "../../icons/glyphs.ts";
import { item, list, texts } from "./org-task-list.css.ts";

/**
 * Something the user should do: its label, such as "Registrierungen
 * freigeben", an optional count of the things it concerns before it and
 * a muted detail below it. The whole row leads to the place where it is
 * done, an address, or onPress, such as a panel that opens.
 */
export type TaskListItem = {
  readonly id: string;
  readonly label: string;
  readonly count?: string;
  readonly detail?: string;
  readonly action: { readonly href: string } | { readonly onPress: () => void };
};

/**
 * The things the user should do, one row each, in the order given.
 */
export function OrgTaskList(props: {
  label: string;
  items: readonly TaskListItem[];
}): ReactElement {
  return (
    <ul className={list} aria-label={props.label}>
      {props.items.map((task) => (
        <li key={task.id} className={item}>
          {task.count !== undefined && (
            <AtomText text={task.count} font="title" color="primary" />
          )}
          <div className={texts}>
            {"href" in task.action ? (
              <AtomLink
                label={task.label}
                href={task.action.href}
                appearance="card"
              />
            ) : (
              <AtomCardButton
                label={task.label}
                accessibleLabel={task.label}
                onPress={task.action.onPress}
              />
            )}
            {task.detail !== undefined && (
              <AtomText text={task.detail} font="body-small" color="muted" />
            )}
          </div>
          <AtomIcon glyph={glyphs.chevronRight} size="s" color="muted" />
        </li>
      ))}
    </ul>
  );
}
