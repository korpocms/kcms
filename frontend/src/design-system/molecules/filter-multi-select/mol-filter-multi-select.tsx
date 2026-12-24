import type { ReactElement } from "react";
import { CheckboxGroup } from "react-aria-components";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomFilterOption } from "../../atoms/filter-option/atom-filter-option.tsx";
import { AtomLabel } from "../../atoms/label/atom-label.tsx";
import { header, options, section } from "./mol-filter-multi-select.css.ts";

/**
 * A filter section that picks which entries a list shows: a checkbox
 * per option, any number checked but never none, a button named
 * selectAll beside the title that checks every option, and on each
 * option a button named only that keeps just that one. selectedIds are
 * the checked options; onChange receives the new ones.
 */
export function MolFilterMultiSelect(props: {
  title: string;
  options: readonly { readonly id: string; readonly label: string }[];
  selectedIds: readonly string[];
  onChange: (ids: readonly string[]) => void;
  selectAll: string;
  only: string;
}): ReactElement {
  const everyId = props.options.map((option) => option.id);
  const hasAll = everyId.every((id) => props.selectedIds.includes(id));
  // A single option leaves nothing to keep it apart from.
  const canNarrow = props.options.length > 1;
  return (
    <CheckboxGroup
      className={section}
      value={[...props.selectedIds]}
      // An empty filter would show nothing; the last checkbox stays on.
      onChange={(ids) => {
        if (ids.length > 0) {
          props.onChange(ids);
        }
      }}
    >
      <div className={header}>
        <AtomLabel text={props.title} />
        <AtomButton
          label={props.selectAll}
          appearance="quiet"
          state={hasAll ? "disabled" : "enabled"}
          onPress={() => props.onChange(everyId)}
        />
      </div>
      <div className={options}>
        {props.options.map((option) => (
          <AtomFilterOption
            key={option.id}
            label={option.label}
            value={option.id}
            only={props.only}
            onOnly={canNarrow ? () => props.onChange([option.id]) : undefined}
          />
        ))}
      </div>
    </CheckboxGroup>
  );
}
