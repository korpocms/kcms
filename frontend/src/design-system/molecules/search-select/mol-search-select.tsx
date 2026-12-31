import type { ReactElement } from "react";
import { ComboBox } from "react-aria-components";
import { AtomComboInput } from "../../atoms/combo-input/atom-combo-input.tsx";
import { AtomFieldError } from "../../atoms/field-error/atom-field-error.tsx";
import { AtomFieldHint } from "../../atoms/field-hint/atom-field-hint.tsx";
import { AtomLabel } from "../../atoms/label/atom-label.tsx";
import { field } from "./mol-search-select.css.ts";

/**
 * A labelled field that picks one of many options, such as a country.
 * Typing narrows the list as the filter's search does: every word must
 * appear in the option, ignoring case and accents. Only an option of the
 * list can be chosen; other text falls back to the chosen one when the
 * field loses focus. value is the chosen option; onChange receives the
 * new one. With isClearable, emptying the field chooses nothing and
 * reports an empty value, for a choice that is optional. The field is
 * invalid exactly while an error is set. swatches,
 * by option, lead options with the CSS colour they name, such as a
 * colour of a palette; null draws the swatch hatched, for a colour not
 * known, and an option missing from it shows no swatch.
 */
export function MolSearchSelect(props: {
  label: string;
  value: string;
  options: readonly string[];
  onChange: (value: string) => void;
  hint?: string;
  error?: string;
  isClearable?: boolean;
  isRequired?: boolean;
  swatches?: ReadonlyMap<string, string | null>;
}): ReactElement {
  return (
    <ComboBox
      className={field}
      defaultItems={props.options.map((name) => ({
        id: name,
        name,
        swatch: props.swatches?.get(name),
      }))}
      selectedKey={props.value === "" ? null : props.value}
      onSelectionChange={(key) => {
        if (key !== null) {
          props.onChange(String(key));
        } else if (props.isClearable === true) {
          props.onChange("");
        }
      }}
      defaultFilter={matches}
      menuTrigger="focus"
      isRequired={props.isRequired ?? false}
      isInvalid={props.error !== undefined}
      validationBehavior="aria"
    >
      <AtomLabel text={props.label} />
      <AtomComboInput />
      <AtomFieldHint text={props.hint} />
      <AtomFieldError text={props.error} />
    </ComboBox>
  );
}

function matches(text: string, query: string): boolean {
  const folded = fold(text);
  return fold(query)
    .split(/\s+/u)
    .every((word) => folded.includes(word));
}

/** Text as compared: lowercase, without accents. */
function fold(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase();
}
