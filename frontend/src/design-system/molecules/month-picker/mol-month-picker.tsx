import { type ReactElement, useState } from "react";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomPopover } from "../../atoms/popover/atom-popover.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { glyphs } from "../../icons/glyphs.ts";
import { months, panel, years } from "./mol-month-picker.css.ts";

/**
 * A button that opens a panel to jump to a month: the year with buttons
 * to the year before and after, and its twelve months, monthNames from
 * January. The month of year and month, from 1, is marked; choosing one
 * calls onSelect and closes the panel. Months before first and after
 * last, each a year and a month from 1, cannot be chosen. labelChoices
 * and appearance are passed to the button, so it keeps one width while
 * its label changes.
 */
export function MolMonthPicker(props: {
  label: string;
  labelChoices?: readonly string[];
  appearance?: "primary" | "secondary";
  year: number;
  month: number;
  monthNames: readonly string[];
  previousYearLabel: string;
  nextYearLabel: string;
  first?: { year: number; month: number };
  last?: { year: number; month: number };
  onSelect: (year: number, month: number) => void;
}): ReactElement {
  const [isOpen, setOpen] = useState(false);
  const [shownYear, setShownYear] = useState(props.year);
  const firstIndex =
    props.first === undefined
      ? Number.NEGATIVE_INFINITY
      : props.first.year * 12 + props.first.month;
  const lastIndex =
    props.last === undefined
      ? Number.POSITIVE_INFINITY
      : props.last.year * 12 + props.last.month;
  const isOutside = (month: number): boolean =>
    shownYear * 12 + month < firstIndex || shownYear * 12 + month > lastIndex;
  return (
    <AtomPopover
      label={props.label}
      labelChoices={props.labelChoices}
      appearance={props.appearance}
      glyph={glyphs.calendar}
      isOpen={isOpen}
      onOpenChange={(open) => {
        setOpen(open);
        setShownYear(props.year);
      }}
    >
      <div className={panel}>
        <div className={years}>
          <AtomButton
            label={props.previousYearLabel}
            glyph={glyphs.chevronLeft}
            appearance="quiet"
            state={shownYear * 12 + 1 <= firstIndex ? "disabled" : "enabled"}
            onPress={() => setShownYear(shownYear - 1)}
          />
          <AtomText text={String(shownYear)} font="label" />
          <AtomButton
            label={props.nextYearLabel}
            glyph={glyphs.chevronRight}
            appearance="quiet"
            state={shownYear * 12 + 12 >= lastIndex ? "disabled" : "enabled"}
            onPress={() => setShownYear(shownYear + 1)}
          />
        </div>
        <div className={months}>
          {props.monthNames.map((name, index) => (
            <AtomButton
              key={name}
              label={name}
              appearance={
                shownYear === props.year && index + 1 === props.month
                  ? "primary"
                  : "secondary"
              }
              state={isOutside(index + 1) ? "disabled" : "enabled"}
              onPress={() => {
                props.onSelect(shownYear, index + 1);
                setOpen(false);
              }}
            />
          ))}
        </div>
      </div>
    </AtomPopover>
  );
}
