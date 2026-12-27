import type { ReactElement } from "react";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomCardButton } from "../../atoms/card-button/atom-card-button.tsx";
import { AtomCount } from "../../atoms/count/atom-count.tsx";
import { AtomIcon } from "../../atoms/icon/atom-icon.tsx";
import { AtomLink } from "../../atoms/link/atom-link.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import type { IconGlyph } from "../../icons/icon-glyph.ts";
import { glyphs } from "../../icons/glyphs.ts";
import { group, item, list, texts } from "./org-task-list.css.ts";

/**
 * Something the user should do: a glyph that tells what it is, its
 * label, such as "Registrierungen freigeben", a muted detail below it
 * and an optional count of the things it concerns at its end, such as
 * the open requests. accessibleLabel names the row for assistive
 * technology and must contain the label, such as "Registrierungen
 * freigeben: 3 offen" or "Chargen eintragen: SS 2027", so rows with the
 * same label stay apart. The whole row leads to the place where it is
 * done, an address, or onPress, such as a panel that opens. An action
 * with its own label, such as "Bestätigen", is a button at the end of
 * the row instead, for a task done right there; the row then is a group
 * of that name, so the button is told apart from the others. Such a row
 * can lead elsewhere too, with a link before the button, such as
 * "Ändern" for what turns out wrong.
 */
export type TaskListItem = {
  readonly id: string;
  readonly glyph: IconGlyph;
  readonly label: string;
  readonly accessibleLabel: string;
  readonly count?: number;
  readonly detail?: string;
  readonly action:
    | { readonly href: string }
    | {
        readonly onPress: () => void;
        readonly label?: string;
        readonly alternative?: {
          readonly label: string;
          readonly href: string;
        };
      };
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
        <li key={task.id}>
          <Row task={task} />
        </li>
      ))}
    </ul>
  );
}

function Row(props: { task: TaskListItem }): ReactElement {
  const { task } = props;
  const button = buttonOf(task.action);
  const content = (
    <>
      <AtomIcon glyph={task.glyph} size="m" color="primary" />
      <div className={texts}>
        <Label task={task} />
        {task.detail !== undefined && (
          <AtomText text={task.detail} font="body-small" color="muted" />
        )}
      </div>
      {task.count !== undefined && (
        <AtomCount count={task.count} tone="primary" />
      )}
      {button?.alternative !== undefined && (
        <AtomLink
          label={button.alternative.label}
          href={button.alternative.href}
          appearance="button"
        />
      )}
      {button === undefined ? (
        <AtomIcon glyph={glyphs.chevronRight} size="s" color="muted" />
      ) : (
        <AtomButton
          label={button.label}
          appearance="primary"
          onPress={button.onPress}
        />
      )}
    </>
  );
  return button === undefined ? (
    <div className={item}>{content}</div>
  ) : (
    <fieldset className={`${item} ${group}`} aria-label={task.accessibleLabel}>
      {content}
    </fieldset>
  );
}

function buttonOf(action: TaskListItem["action"]):
  | {
      readonly label: string;
      readonly onPress: () => void;
      readonly alternative?: { readonly label: string; readonly href: string };
    }
  | undefined {
  return "label" in action && action.label !== undefined
    ? {
        label: action.label,
        onPress: action.onPress,
        alternative: action.alternative,
      }
    : undefined;
}

function Label(props: { task: TaskListItem }): ReactElement {
  const { task } = props;
  if ("href" in task.action) {
    return (
      <AtomLink
        label={task.label}
        accessibleLabel={task.accessibleLabel}
        href={task.action.href}
        appearance="card"
      />
    );
  }
  if (buttonOf(task.action) !== undefined) {
    return <AtomText text={task.label} font="label" />;
  }
  return (
    <AtomCardButton
      label={task.label}
      accessibleLabel={task.accessibleLabel}
      onPress={task.action.onPress}
    />
  );
}
