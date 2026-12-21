import { type ReactElement, useId } from "react";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomSkeleton } from "../../atoms/skeleton/atom-skeleton.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import {
  actionHeader,
  empty,
  entry,
  header,
  heading,
  list,
  placeholder,
  section,
} from "./org-name-list.css.ts";

/**
 * One entry of a name list, with an optional muted detail after the name.
 */
export type NameListItem = {
  readonly name: string;
  readonly detail?: string;
};

/**
 * A titled, read-only list of names in the order given, or emptyText
 * when there are none. The list is named by the visible title; the
 * section is no landmark, since a page shows several such lists. A
 * description below the title says what the names mean. With action, a
 * quiet button at the end of the title row starts editing, for example
 * in a panel. With loadingLabel, placeholder lines stand in for the names
 * and read the label, such as "Lädt …", to assistive technology.
 */
export function OrgNameList(props: {
  title: string;
  items: readonly NameListItem[];
  emptyText: string;
  description?: string;
  action?: { label: string; onPress: () => void };
  loadingLabel?: string;
}): ReactElement {
  const titleId = useId();
  return (
    <section className={section}>
      <div className={props.action === undefined ? header : actionHeader}>
        <div className={heading}>
          <div id={titleId}>
            <AtomText text={props.title} font="label" element="h3" />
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
        {props.action !== undefined && (
          <AtomButton
            label={props.action.label}
            appearance="quiet"
            onPress={props.action.onPress}
          />
        )}
      </div>
      {body(props, titleId)}
    </section>
  );
}

function body(
  props: Parameters<typeof OrgNameList>[0],
  titleId: string,
): ReactElement {
  if (props.loadingLabel !== undefined) {
    return (
      <ul className={list} aria-labelledby={titleId} aria-busy="true">
        {placeholderRows.map((row) => (
          <li key={row} className={entry}>
            <div className={placeholder}>
              <AtomSkeleton
                shape="line"
                label={row === 0 ? props.loadingLabel : undefined}
              />
            </div>
          </li>
        ))}
      </ul>
    );
  }
  if (props.items.length === 0) {
    return (
      <div className={empty}>
        <AtomText text={props.emptyText} font="body" color="muted" />
      </div>
    );
  }
  return (
    <ul className={list} aria-labelledby={titleId}>
      {props.items.map((item) => (
        <li key={`${item.name} ${item.detail ?? ""}`} className={entry}>
          <AtomText text={item.name} font="body" />
          {item.detail !== undefined && (
            <AtomText text={item.detail} font="body" color="muted" />
          )}
        </li>
      ))}
    </ul>
  );
}

const placeholderRows = [0, 1, 2];
