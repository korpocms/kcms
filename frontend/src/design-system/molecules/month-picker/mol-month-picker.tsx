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
 * calls onSelect and closes the panel. labelChoices are passed to the
 * button, so it keeps one width while its label changes.
 */
export function MolMonthPicker(props: {
  label: string;
  labelChoices?: readonly string[];
  year: number;
  month: number;
  monthNames: readonly string[];
  previousYearLabel: string;
  nextYearLabel: string;
  onSelect: (year: number, month: number) => void;
}): ReactElement {
  const [isOpen, setOpen] = useState(false);
  const [shownYear, setShownYear] = useState(props.year);
  return (
    <AtomPopover
      label={props.label}
      labelChoices={props.labelChoices}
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
            onPress={() => setShownYear(shownYear - 1)}
          />
          <AtomText text={String(shownYear)} font="label" />
          <AtomButton
            label={props.nextYearLabel}
            glyph={glyphs.chevronRight}
            appearance="quiet"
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
