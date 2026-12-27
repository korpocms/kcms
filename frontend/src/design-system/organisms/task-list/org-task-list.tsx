import type { ReactElement } from "react";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomCardButton } from "../../atoms/card-button/atom-card-button.tsx";
import { AtomCount } from "../../atoms/count/atom-count.tsx";
import { AtomIcon } from "../../atoms/icon/atom-icon.tsx";
import { AtomLink } from "../../atoms/link/atom-link.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import type { IconGlyph } from "../../icons/icon-glyph.ts";
import { glyphs } from "../../icons/glyphs.ts";
import { item, list, texts } from "./org-task-list.css.ts";

/**
 * Something the user should do: a glyph that tells what it is, its
 * label, such as "Registrierungen freigeben", a muted detail below it
 * and an optional count of the things it concerns at its end, such as
 * the open requests, with the row's name for assistive technology
 * that includes it, such as "Registrierungen freigeben: 3 offen". The whole row leads to the place where it is
 * done, an address, or onPress, such as a panel that opens. An action
 * with its own label, such as "Bestätigen", is a button at the end of
 * the row instead, for a task done right there.
 */
export type TaskListItem = {
  readonly id: string;
  readonly glyph: IconGlyph;
  readonly label: string;
  readonly count?: { readonly value: number; readonly label: string };
  readonly detail?: string;
  readonly action:
    | { readonly href: string }
    | { readonly onPress: () => void; readonly label?: string };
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
          <AtomIcon glyph={task.glyph} size="m" color="primary" />
          <div className={texts}>
            <Label task={task} />
            {task.detail !== undefined && (
              <AtomText text={task.detail} font="body-small" color="muted" />
            )}
          </div>
          {task.count !== undefined && <AtomCount count={task.count.value} />}
          {"label" in task.action && task.action.label !== undefined ? (
            <AtomButton
              label={task.action.label}
              appearance="secondary"
              onPress={task.action.onPress}
            />
          ) : (
            <AtomIcon glyph={glyphs.chevronRight} size="s" color="muted" />
          )}
        </li>
      ))}
    </ul>
  );
}

function Label(props: { task: TaskListItem }): ReactElement {
  const { task } = props;
  if ("href" in task.action) {
    return (
      <AtomLink
        label={task.label}
        accessibleLabel={task.count?.label}
        href={task.action.href}
        appearance="card"
      />
    );
  }
  if (task.action.label !== undefined) {
    return <AtomText text={task.label} font="label" />;
  }
  return (
    <AtomCardButton
      label={task.label}
      accessibleLabel={task.count?.label ?? task.label}
      onPress={task.action.onPress}
    />
  );
}
