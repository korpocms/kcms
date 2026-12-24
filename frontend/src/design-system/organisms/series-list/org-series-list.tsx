import type { ReactElement } from "react";
import { AtomListOption } from "../../atoms/list-option/atom-list-option.tsx";
import type { PlotColorRole } from "../../atoms/plot/roles/plot-color-role.ts";
import { AtomSwatch } from "../../atoms/swatch/atom-swatch.tsx";
import type { SwatchShapeRole } from "../../atoms/swatch/roles/swatch-shape-role.ts";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { list } from "./org-series-list.css.ts";

/**
 * A series in a series list: its name, its colour in the chart, and a
 * value already formatted, such as the value at the cursor or a total.
 */
export type SeriesListItem = {
  readonly id: string;
  readonly label: string;
  readonly value: string;
  readonly color: PlotColorRole;
};

/**
 * The series of a chart as a list, named by label for assistive
 * technology: each with the swatch of its colour in the shape of its
 * mark, its name, and its value at the end. The list is as tall as its
 * series; the caller places it beside the chart or below it and limits
 * its height, such as the aside of a dashboard panel, which scrolls it.
 * Pressing a series, by pointer or keyboard, calls onSelect with its id;
 * the series with selectedId is marked as chosen, such as the one the
 * chart highlights. The series the pointer rests on or the keyboard
 * focus is on shows a dimmed version of its colour, and onHoverChange
 * gets its id, or null once it is left, so the chart can highlight it
 * too.
 */
export function OrgSeriesList(props: {
  label: string;
  items: readonly SeriesListItem[];
  shape: SwatchShapeRole;
  selectedId?: string;
  onSelect: (id: string) => void;
  onHoverChange?: (id: string | null) => void;
}): ReactElement {
  const onHoverChange = props.onHoverChange;
  return (
    <ul className={list} aria-label={props.label}>
      {props.items.map((item) => (
        <li key={item.id}>
          <AtomListOption
            label={item.label}
            start={<AtomSwatch color={item.color} shape={props.shape} />}
            end={<AtomText text={item.value} font="body-small" />}
            isSelected={item.id === props.selectedId}
            tint={item.color}
            onPress={() => props.onSelect(item.id)}
            onHoverChange={
              onHoverChange === undefined
                ? undefined
                : (isHovered) => onHoverChange(isHovered ? item.id : null)
            }
          />
        </li>
      ))}
    </ul>
  );
}
