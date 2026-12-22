import { type ReactElement, useState } from "react";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomListOption } from "../../atoms/list-option/atom-list-option.tsx";
import { AtomPopover } from "../../atoms/popover/atom-popover.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { glyphs } from "../../icons/glyphs.ts";
import { MolDateField } from "../../molecules/date-field/mol-date-field.tsx";
import {
  apply,
  column,
  grid,
  panel,
  quickBesideTheSidebar,
  quickOnPhone,
  section,
} from "./org-time-range-picker.css.ts";

/**
 * A range of time to choose from: label names it, shortLabel is its name
 * where room is short, such as on a phone.
 */
export type TimeRangeChoice = {
  readonly id: string;
  readonly label: string;
  readonly shortLabel: string;
};

/**
 * A button with a clock that shows the active time range, value, and
 * opens a panel to change it; label names the panel for assistive
 * technology, and the button is named by the value it shows. The button
 * is tinted while isChanged, because a range off its default is easy to
 * forget. The caller controls whether the panel is open.
 *
 * The panel offers quick ranges, such as the last 15 minutes, and an
 * exact range. Beside the sidebar the exact range stands on the left and
 * the quick ranges on the right, each by its label; on a phone the quick
 * ranges come first, by their short labels in three columns. Choosing a
 * quick range calls quick.onSelect and closes the panel through
 * onOpenChange with false.
 *
 * The exact range takes a start and an end, each a date and a time in
 * timeZone, as UTC moments such as 2027-01-16T19:15:00.000Z. Each time
 * the panel opens, its fields start from exact.from and exact.to, so an
 * edit that is not applied is discarded. Either may stay empty for an
 * open end. Applying calls exact.onApply with both, unless the end is
 * not after the start: then the end field shows exact.orderError until
 * the order is right. The caller closes the panel after applying.
 */
export function OrgTimeRangePicker(props: {
  label: string;
  value: string;
  isChanged: boolean;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  quick: {
    title: string;
    choices: readonly TimeRangeChoice[];
    selectedId: string | null;
    onSelect: (id: string) => void;
  };
  exact: {
    title: string;
    fromLabel: string;
    toLabel: string;
    hint: string;
    applyLabel: string;
    orderError: string;
    timeZone: string;
    from: string;
    to: string;
    onApply: (from: string, to: string) => void;
  };
}): ReactElement {
  const [from, setFrom] = useState(props.exact.from);
  const [to, setTo] = useState(props.exact.to);
  const [isOrderChecked, setOrderChecked] = useState(false);
  const isOutOfOrder =
    from !== "" && to !== "" && Date.parse(to) <= Date.parse(from);
  const select = (id: string): void => {
    props.quick.onSelect(id);
    props.onOpenChange(false);
  };
  const quickChoices = (isShort: boolean): ReactElement => (
    <ul className={isShort ? grid : column}>
      {props.quick.choices.map((choice) => (
        <li key={choice.id}>
          <AtomListOption
            label={isShort ? choice.shortLabel : choice.label}
            isSelected={choice.id === props.quick.selectedId}
            onPress={() => select(choice.id)}
          />
        </li>
      ))}
    </ul>
  );
  return (
    <AtomPopover
      label={props.value}
      panelLabel={props.label}
      appearance={props.isChanged ? "changed" : "secondary"}
      width="wide"
      glyph={glyphs.clock}
      isOpen={props.isOpen}
      onOpenChange={(isOpen) => {
        if (isOpen) {
          setFrom(props.exact.from);
          setTo(props.exact.to);
          setOrderChecked(false);
        }
        props.onOpenChange(isOpen);
      }}
    >
      <div className={panel}>
        <div className={quickOnPhone}>
          <AtomText
            text={props.quick.title}
            font="label"
            color="muted"
            element="h2"
          />
          {quickChoices(true)}
        </div>
        <div className={section}>
          <AtomText
            text={props.exact.title}
            font="label"
            color="muted"
            element="h2"
          />
          <MolDateField
            label={props.exact.fromLabel}
            value={from}
            onChange={setFrom}
            timeZone={props.exact.timeZone}
          />
          <MolDateField
            label={props.exact.toLabel}
            value={to}
            onChange={setTo}
            timeZone={props.exact.timeZone}
            hint={props.exact.hint}
            error={
              isOrderChecked && isOutOfOrder
                ? props.exact.orderError
                : undefined
            }
          />
          <div className={apply}>
            <AtomButton
              label={props.exact.applyLabel}
              appearance="primary"
              onPress={() => {
                setOrderChecked(true);
                if (!isOutOfOrder) {
                  props.exact.onApply(from, to);
                }
              }}
            />
          </div>
        </div>
        <div className={quickBesideTheSidebar}>
          <AtomText
            text={props.quick.title}
            font="label"
            color="muted"
            element="h2"
          />
          {quickChoices(false)}
        </div>
      </div>
    </AtomPopover>
  );
}
