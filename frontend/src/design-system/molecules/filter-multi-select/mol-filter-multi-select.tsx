import { type ReactElement, useState } from "react";
import { CheckboxGroup, SearchField } from "react-aria-components";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomFilterOption } from "../../atoms/filter-option/atom-filter-option.tsx";
import { AtomBackButton } from "../../atoms/back-button/atom-back-button.tsx";
import { AtomLabel } from "../../atoms/label/atom-label.tsx";
import { AtomSearchInput } from "../../atoms/search-input/atom-search-input.tsx";
import {
  header,
  navBar,
  options,
  section,
} from "./mol-filter-multi-select.css.ts";

/** From this many options on, a list gets a search and shows a part. */
const LONG_LIST = 13;

/** How many options a long list shows before "show more", besides the chosen. */
const FIRST_OPTIONS = 15;

/**
 * A filter section that picks which entries a list shows: a checkbox
 * per option, any number checked but never none, a button named
 * selectAll beside the title that checks every option, and on each
 * option a button named only that keeps just that one. selectedIds are
 * the checked options; onChange receives the new ones. With search, a
 * list of more than 12 options gets a search field that only narrows
 * the options shown, by their label and matches, such as a semester's
 * other spellings; it writes nothing. isSearchable gives a shorter list
 * the search too. Such a list shows the options
 * checked when it opened first, unless all were, then the first 15 of
 * the rest and a button that shows them all. With back, its header is a
 * navigation bar, as on iOS: a button back at the start, such as
 * "‹ Filter", the title in the middle, and select all at the end.
 */
export function MolFilterMultiSelect(props: {
  title: string;
  back?: { readonly label: string; readonly onPress: () => void };
  options: readonly {
    readonly id: string;
    readonly label: string;
    readonly matches?: string;
  }[];
  selectedIds: readonly string[];
  onChange: (ids: readonly string[]) => void;
  selectAll: string;
  only: string;
  search?: {
    readonly label: (title: string) => string;
    readonly more: (count: number) => string;
  };
  isSearchable?: boolean;
}): ReactElement {
  const everyId = props.options.map((option) => option.id);
  const hasAll = everyId.every((id) => props.selectedIds.includes(id));
  // A single option leaves nothing to keep it apart from.
  const canNarrow = props.options.length > 1;
  // Kept from the opening, so a ticked option does not jump to the top.
  const [pinned] = useState(() => (hasAll ? [] : props.selectedIds));
  const [query, setQuery] = useState("");
  const [isExpanded, setExpanded] = useState(false);
  const search =
    props.isSearchable === true || props.options.length >= LONG_LIST
      ? props.search
      : undefined;
  const words = fold(query)
    .split(/\s+/u)
    .filter((word) => word !== "");
  const matching = props.options.filter((option) =>
    words.every((word) =>
      fold(`${option.label} ${option.matches ?? ""}`).includes(word),
    ),
  );
  const first = matching.filter((option) => pinned.includes(option.id));
  const rest = matching.filter((option) => !pinned.includes(option.id));
  const isCut =
    search !== undefined &&
    words.length === 0 &&
    !isExpanded &&
    rest.length > FIRST_OPTIONS;
  const shown =
    search === undefined
      ? props.options
      : [...first, ...(isCut ? rest.slice(0, FIRST_OPTIONS) : rest)];
  return (
    <CheckboxGroup
      className={section}
      aria-label={props.title}
      value={[...props.selectedIds]}
      // An empty filter would show nothing; the last checkbox stays on.
      onChange={(ids) => {
        if (ids.length > 0) {
          props.onChange(ids);
        }
      }}
    >
      <div className={props.back === undefined ? header : navBar}>
        {props.back !== undefined && (
          <AtomBackButton
            label={props.back.label}
            onPress={props.back.onPress}
          />
        )}
        <AtomLabel text={props.title} />
        <AtomButton
          label={props.selectAll}
          appearance="quiet"
          state={hasAll ? "disabled" : "enabled"}
          onPress={() => props.onChange(everyId)}
        />
      </div>
      {search !== undefined && (
        <SearchField
          aria-label={search.label(props.title)}
          value={query}
          onChange={setQuery}
        >
          <AtomSearchInput placeholder={search.label(props.title)} />
        </SearchField>
      )}
      <div className={options}>
        {shown.map((option) => (
          <AtomFilterOption
            key={option.id}
            label={option.label}
            value={option.id}
            only={props.only}
            onOnly={canNarrow ? () => props.onChange([option.id]) : undefined}
          />
        ))}
      </div>
      {search !== undefined && isCut && (
        <AtomButton
          label={search.more(rest.length - FIRST_OPTIONS)}
          appearance="quiet"
          onPress={() => setExpanded(true)}
        />
      )}
    </CheckboxGroup>
  );
}

/** Text as compared: lowercase, without accents. */
function fold(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase();
}
