import type { ReactElement } from "react";
import { SearchField } from "react-aria-components";
import { AtomLabel } from "../../atoms/label/atom-label.tsx";
import { AtomSearchInput } from "../../atoms/search-input/atom-search-input.tsx";
import { field } from "./mol-search-field.css.ts";

/**
 * A labelled search field, such as above a list whose entries it narrows
 * down while the user types. Escape clears it.
 */
export function MolSearchField(props: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}): ReactElement {
  return (
    <SearchField
      className={field}
      value={props.value}
      onChange={props.onChange}
    >
      <AtomLabel text={props.label} />
      <AtomSearchInput />
    </SearchField>
  );
}
