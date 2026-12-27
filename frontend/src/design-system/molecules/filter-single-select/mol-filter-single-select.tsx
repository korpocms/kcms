import type { ReactElement } from "react";
import { RadioGroup } from "react-aria-components";
import { AtomBackButton } from "../../atoms/back-button/atom-back-button.tsx";
import { AtomLabel } from "../../atoms/label/atom-label.tsx";
import { AtomCheckOption } from "../../atoms/check-option/atom-check-option.tsx";
import { navBar, options, section } from "./mol-filter-single-select.css.ts";

/**
 * A filter section that picks one way to show a list, such as its
 * grouping: one row per option, the chosen one ticked, as in a menu.
 * With back, its header is a navigation bar, as on iOS: a button back
 * at the start, such as "‹ Filter", and the title in the middle. selectedId is the
 * chosen option; onChange receives the new one.
 */
export function MolFilterSingleSelect(props: {
  title: string;
  back?: { readonly label: string; readonly onPress: () => void };
  options: readonly { readonly id: string; readonly label: string }[];
  selectedId: string;
  onChange: (id: string) => void;
}): ReactElement {
  return (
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
  );
}
