import type { ReactElement } from "react";
import { RadioGroup } from "react-aria-components";
import { AtomCheckOption } from "../../atoms/check-option/atom-check-option.tsx";
import { AtomBackButton } from "../../atoms/back-button/atom-back-button.tsx";
import { AtomLabel } from "../../atoms/label/atom-label.tsx";
import {
  navBar,
  options,
  section,
  separator,
} from "./mol-filter-sort-select.css.ts";

/** Which way a list is sorted. */
export type SortDirection = "asc" | "desc";

/**
 * How a list is sorted, as in a menu: the fields it can sort by, the
 * chosen one ticked, and below a line the direction, ticked too.
 * directions names the two directions, such as "Aufsteigend" and
 * "Absteigend"; onChange and onDirection receive the new choice. With
 * back, its header is a navigation bar, as on iOS: a button back at the
 * start, such as "‹ Filter", and the title in the middle.
 */
export function MolFilterSortSelect(props: {
  title: string;
  back?: { readonly label: string; readonly onPress: () => void };
  options: readonly { readonly id: string; readonly label: string }[];
  selectedId: string;
  onChange: (id: string) => void;
  direction: SortDirection;
  directions: { readonly asc: string; readonly desc: string };
  directionTitle: string;
  onDirection: (direction: SortDirection) => void;
}): ReactElement {
  return (
    <div className={section}>
      <RadioGroup
        className={section}
        aria-label={props.title}
        value={props.selectedId}
        onChange={props.onChange}
      >
        {props.back === undefined ? (
          <AtomLabel text={props.title} />
        ) : (
          <div className={navBar}>
            <AtomBackButton
              label={props.back.label}
              onPress={props.back.onPress}
            />
            <AtomLabel text={props.title} />
          </div>
        )}
        <div className={options}>
          {props.options.map((option) => (
            <AtomCheckOption
              key={option.id}
              label={option.label}
              value={option.id}
            />
          ))}
        </div>
      </RadioGroup>
      <div className={separator} />
      <RadioGroup
        className={options}
        aria-label={props.directionTitle}
        value={props.direction}
        onChange={(direction) =>
          props.onDirection(direction === "asc" ? "asc" : "desc")
        }
      >
        <AtomCheckOption label={props.directions.desc} value="desc" />
        <AtomCheckOption label={props.directions.asc} value="asc" />
      </RadioGroup>
    </div>
  );
}
