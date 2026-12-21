import { type ReactElement, useId } from "react";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { empty, entry, header, list, section } from "./org-name-list.css.ts";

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
 * section is no landmark, since a page shows several such lists.
 */
export function OrgNameList(props: {
  title: string;
  items: readonly NameListItem[];
  emptyText: string;
}): ReactElement {
  const titleId = useId();
  return (
    <section className={section}>
      <div className={header} id={titleId}>
        <AtomText text={props.title} font="label" element="h3" />
      </div>
      {props.items.length === 0 ? (
        <div className={empty}>
          <AtomText text={props.emptyText} font="body" color="muted" />
        </div>
      ) : (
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
      )}
    </section>
  );
}
