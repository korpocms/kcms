import type { ReactElement, ReactNode } from "react";
import { useSectionLevel } from "../../atoms/panel/panel-context.ts";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { MolSwitchField } from "../../molecules/switch-field/mol-switch-field.tsx";
import {
  header,
  list,
  noticeRow,
  row,
  section,
  texts,
} from "./org-switch-section.css.ts";

/**
 * One row of a switch section: its label, an optional muted description,
 * and the switch, or for what cannot be changed here a text that says how
 * it stands.
 */
export type SwitchSectionRow = {
  readonly id: string;
  readonly label: string;
  readonly description?: string;
  readonly value:
    | {
        readonly kind: "switch";
        readonly isSelected: boolean;
        readonly onChange: (isSelected: boolean) => void;
      }
    | { readonly kind: "text"; readonly text: string };
};

/**
 * A titled section whose rows are turned on and off at once, without an
 * edit button, such as what someone wants to receive. The notice, such as
 * why the last change failed, sits between the title and the rows.
 */
export function OrgSwitchSection(props: {
  title: string;
  notice?: ReactNode;
  rows: readonly SwitchSectionRow[];
}): ReactElement {
  const level = useSectionLevel();
  return (
    <section className={section}>
      <div className={header}>
        <AtomText
          text={props.title}
          font="label"
          element={`h${level}` as const}
        />
      </div>
      {props.notice !== undefined && props.notice !== null && (
        <div className={noticeRow}>{props.notice}</div>
      )}
      <ul className={list}>
        {props.rows.map((entry) => (
          <li key={entry.id} className={row}>
            <Row row={entry} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function Row(props: { row: SwitchSectionRow }): ReactElement {
  const { label, description, value } = props.row;
  if (value.kind === "switch") {
    return (
      <MolSwitchField
        look="row"
        label={label}
        description={description}
        isSelected={value.isSelected}
        onChange={value.onChange}
      />
    );
  }
  return (
    <div className={texts}>
      <AtomText text={label} font="label" />
      {description !== undefined && (
        <AtomText text={description} font="body-small" color="muted" />
      )}
      <AtomText text={value.text} font="body-small" />
    </div>
  );
}
