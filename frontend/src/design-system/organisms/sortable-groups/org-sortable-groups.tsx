import {
  type ReactElement,
  type ReactNode,
  useId,
  useLayoutEffect,
  useRef,
} from "react";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { glyphs } from "../../icons/glyphs.ts";
import { actions, group, header, list } from "./org-sortable-groups.css.ts";

/**
 * One group of fields: its title and the labels of its buttons, which
 * must name the group, such as "Baustein 2 nach oben".
 */
export type SortableGroup = {
  readonly id: string;
  readonly title: string;
  readonly fields: ReactNode;
  readonly moveUpLabel: string;
  readonly moveDownLabel: string;
  readonly removeLabel: string;
};

/**
 * Framed groups of fields whose order matters, such as the blocks of a
 * page. Buttons move a group one place up or down, or remove it, so
 * pointer and keyboard work alike; onMove gets the group and its new
 * index, and the caller reorders the groups. The pressed button keeps the
 * focus while its group moves, so pressing on moves it further. After a
 * removal, the group that takes its place has the focus. emptyText shows while there are none.
 */
export function OrgSortableGroups(props: {
  label: string;
  emptyText: string;
  groups: readonly SortableGroup[];
  onMove: (id: string, toIndex: number) => void;
  onRemove: (id: string) => void;
}): ReactElement {
  const titleId = useId();
  const listElement = useRef<HTMLUListElement>(null);
  const pressed = useRef<Element | null>(null);
  const shownIds = useRef(props.groups.map((entry) => entry.id));
  const ids = props.groups.map((entry) => entry.id);

  // Moving or removing an element in the document takes the focus from its content.
  useLayoutEffect(() => {
    const before = shownIds.current;
    if (before.join() === ids.join()) {
      return;
    }
    shownIds.current = ids;
    const button = pressed.current;
    pressed.current = null;
    if (ids.length === before.length) {
      if (button instanceof HTMLElement && button.isConnected) {
        button.focus();
      }
      return;
    }
    if (button !== null && ids.length < before.length) {
      const at = before.findIndex((id) => !ids.includes(id));
      const next = listElement.current?.children.item(
        Math.min(at, ids.length - 1),
      );
      if (next instanceof HTMLElement) {
        next.focus();
      }
    }
  });

  const press = (action: () => void) => () => {
    pressed.current = document.activeElement;
    action();
  };

  return (
    <>
      {props.groups.length === 0 && (
        <AtomText text={props.emptyText} font="body" color="muted" />
      )}
      <ul ref={listElement} className={list} aria-label={props.label}>
        {props.groups.map((entry, index) => (
          <li
            key={entry.id}
            className={group}
            tabIndex={-1}
            aria-labelledby={`${titleId}-${entry.id}`}
          >
            <div className={header}>
              <div id={`${titleId}-${entry.id}`}>
                <AtomText text={entry.title} font="label" />
              </div>
              <div className={actions}>
                <AtomButton
                  label={entry.moveUpLabel}
                  glyph={glyphs.chevronUp}
                  appearance="secondary"
                  state={index === 0 ? "disabled" : "enabled"}
                  isFocusableWhenDisabled
                  onPress={press(() => props.onMove(entry.id, index - 1))}
                />
                <AtomButton
                  label={entry.moveDownLabel}
                  glyph={glyphs.chevronDown}
                  appearance="secondary"
                  state={
                    index === props.groups.length - 1 ? "disabled" : "enabled"
                  }
                  isFocusableWhenDisabled
                  onPress={press(() => props.onMove(entry.id, index + 1))}
                />
                <AtomButton
                  label={entry.removeLabel}
                  glyph={glyphs.close}
                  appearance="secondary"
                  onPress={press(() => props.onRemove(entry.id))}
                />
              </div>
            </div>
            {entry.fields}
          </li>
        ))}
      </ul>
    </>
  );
}
