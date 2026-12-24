import type { ReactElement } from "react";
import { RadioGroup } from "react-aria-components";
import { AtomLabel } from "../../atoms/label/atom-label.tsx";
import { AtomRadio } from "../../atoms/radio/atom-radio.tsx";
import { options, section } from "./mol-filter-single-select.css.ts";

/**
 * A filter section that picks one way to show a list, such as its
 * grouping or its order: a radio button per option. selectedId is the
 * chosen option; onChange receives the new one.
 */
export function MolFilterSingleSelect(props: {
  title: string;
  options: readonly { readonly id: string; readonly label: string }[];
  selectedId: string;
  onChange: (id: string) => void;
}): ReactElement {
  return (
    <RadioGroup
      className={section}
      value={props.selectedId}
      onChange={props.onChange}
    >
      <AtomLabel text={props.title} />
      <div className={options}>
        {props.options.map((option) => (
          <AtomRadio key={option.id} label={option.label} value={option.id} />
        ))}
      </div>
    </RadioGroup>
  );
}
