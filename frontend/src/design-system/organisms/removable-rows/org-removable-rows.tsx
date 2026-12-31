import { type ReactElement, type ReactNode, useEffect, useRef } from "react";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import type { ButtonState } from "../../atoms/button/state/button-state.ts";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { MolRemovableRow } from "../../molecules/removable-row/mol-removable-row.tsx";
import {
  add,
  group,
  item,
  legend,
  list,
  reveal,
} from "./org-removable-rows.css.ts";

/**
 * One row of the group: its two fields and the button that removes it, as
 * MolRemovableRow takes them, and below them a field that few rows need,
 * such as a note, or the button that reveals it. The accessibleLabel of
 * that button starts with its label and names the row. id stays with the
 * row while others come and go, so its fields keep their input.
 * Without further, the row is only its two fields.
 */
export type RemovableRowItem = {
  readonly id: string;
  readonly short: ReactNode;
  readonly long: ReactNode;
  readonly remove: { readonly label: string; readonly onPress: () => void };
  readonly further?:
    | {
        readonly kind: "button";
        readonly label: string;
        readonly accessibleLabel: string;
        readonly onPress: () => void;
      }
    | { readonly kind: "field"; readonly field: ReactNode };
};

/**
 * A titled part of a form that edits a list in place, such as the dated
 * steps of a membership: one row per item, divided by hairlines, and a
 * button below them that adds a row. Assistive technology reads the title
 * with each field. Once a row is removed, the focus moves to the one that
 * takes its place; a dialog would otherwise move it to its first field.
 */
export function OrgRemovableRows(props: {
  title: string;
  rows: readonly RemovableRowItem[];
  add: { label: string; state: ButtonState; onPress: () => void };
}): ReactElement {
  const fieldset = useRef<HTMLFieldSetElement>(null);
  const removedAt = useRef<number | null>(null);
  const count = props.rows.length;
  // biome-ignore lint/correctness/useExhaustiveDependencies: a removed row changes the count.
  useEffect(() => {
    if (removedAt.current === null) {
      return;
    }
    const items = fieldset.current?.querySelectorAll<HTMLElement>("li") ?? [];
    const next =
      items[Math.min(removedAt.current, items.length - 1)] ??
      fieldset.current?.querySelector<HTMLElement>("button");
    removedAt.current = null;
    next?.focus();
  }, [count]);
  return (
    <fieldset ref={fieldset} className={group}>
      <legend className={legend}>
        <AtomText text={props.title} font="label" />
      </legend>
      {count > 0 && (
        <ul className={list}>
          {props.rows.map((row, index) => (
            <li key={row.id} className={item} tabIndex={-1}>
              <MolRemovableRow
                short={row.short}
                long={row.long}
                remove={{
                  label: row.remove.label,
                  onPress: () => {
                    removedAt.current = index;
                    row.remove.onPress();
                  },
                }}
              />
              {row.further !== undefined && <Further further={row.further} />}
            </li>
          ))}
        </ul>
      )}
      <div className={add}>
        <AtomButton
          label={props.add.label}
          appearance="secondary"
          state={props.add.state}
          onPress={props.add.onPress}
        />
      </div>
    </fieldset>
  );
}

/**
 * The further field or the button that reveals it. The field takes the
 * focus of the button it replaces, which would otherwise be lost.
 */
function Further(props: {
  further: NonNullable<RemovableRowItem["further"]>;
}): ReactElement {
  const { further } = props;
  const field = useRef<HTMLDivElement>(null);
  const isRevealed = useRef(false);
  useEffect(() => {
    if (further.kind === "field" && isRevealed.current) {
      isRevealed.current = false;
      field.current
        ?.querySelector<HTMLElement>("input, textarea, button")
        ?.focus();
    }
  }, [further.kind]);
  if (further.kind === "field") {
    return <div ref={field}>{further.field}</div>;
  }
  return (
    <div className={reveal}>
      <AtomButton
        label={further.label}
        accessibleLabel={further.accessibleLabel}
        appearance="quiet"
        onPress={() => {
          isRevealed.current = true;
          further.onPress();
        }}
      />
    </div>
  );
}
