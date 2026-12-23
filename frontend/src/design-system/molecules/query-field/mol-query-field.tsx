import type { ReactElement } from "react";
import { SearchField } from "react-aria-components";
import { AtomIcon } from "../../atoms/icon/atom-icon.tsx";
import { AtomLabel } from "../../atoms/label/atom-label.tsx";
import { AtomLink } from "../../atoms/link/atom-link.tsx";
import {
  AtomQueryInput,
  type QueryMark,
} from "../../atoms/query-input/atom-query-input.tsx";
import { AtomRemovableChip } from "../../atoms/removable-chip/atom-removable-chip.tsx";
import { glyphs } from "../../icons/glyphs.ts";
import { field, hint as hintRow } from "./mol-query-field.css.ts";

/**
 * A labelled field for a search query above a list, such as one that
 * understands keywords like "semester:". marks colour the parts of the
 * query, such as keywords, and draw a wavy line under a part that cannot
 * be understood. fixedChip, such as the folder that is open, shows as a
 * chip before the query; its button, or Backspace at the start of an
 * empty query, removes it. hint shows below the field as a link, such as
 * to open the same query where more of it is understood. placeholder
 * shows in the empty field, such as an example query. Escape clears
 * the query. Every change calls onQueryChange at once; waiting for the
 * user to stop typing is up to the caller.
 */
export function MolQueryField(props: {
  label: string;
  query: string;
  onQueryChange: (query: string) => void;
  marks: readonly QueryMark[];
  placeholder?: string;
  fixedChip?: {
    readonly label: string;
    readonly removeLabel: string;
    readonly onRemove: () => void;
  };
  hint?: { readonly text: string; readonly href: string };
}): ReactElement {
  const fixedChip = props.fixedChip;
  return (
    <div className={field}>
      <SearchField
        className={field}
        value={props.query}
        onChange={props.onQueryChange}
      >
        <AtomLabel text={props.label} />
        <AtomQueryInput
          value={props.query}
          marks={props.marks}
          placeholder={props.placeholder}
          start={
            fixedChip === undefined ? undefined : (
              <AtomRemovableChip
                label={fixedChip.label}
                removeLabel={fixedChip.removeLabel}
                onRemove={fixedChip.onRemove}
              />
            )
          }
          onKey={(key) => {
            if (
              key === "BackspaceAtStart" &&
              fixedChip !== undefined &&
              props.query === ""
            ) {
              fixedChip.onRemove();
              return true;
            }
            return false;
          }}
        />
      </SearchField>
      {props.hint !== undefined && (
        <div className={hintRow}>
          <AtomIcon glyph={glyphs.info} size="s" color="primary" />
          <AtomLink label={props.hint.text} href={props.hint.href} />
        </div>
      )}
    </div>
  );
}
