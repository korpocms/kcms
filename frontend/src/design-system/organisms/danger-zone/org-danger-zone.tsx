import type { ReactElement } from "react";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import type { ButtonState } from "../../atoms/button/state/button-state.ts";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { AtomTooltip } from "../../atoms/tooltip/atom-tooltip.tsx";
import { header, row, rowList, section, text } from "./org-danger-zone.css.ts";

/**
 * One consequential action of a danger zone: what it does, what follows
 * from it, and the button that starts it.
 */
export type DangerZoneRow = {
  readonly title: string;
  readonly description: string;
  readonly action: {
    readonly label: string;
    readonly onPress: () => void;
    readonly state?: ButtonState;
    /** Why the action is not possible, shown as a tooltip while it is disabled. */
    readonly disabledReason?: string;
  };
};

/**
 * A titled card with a danger edge that gathers consequential actions,
 * such as blocking an account. Each row names the action and its
 * consequence, with a danger button at the end; rows stack on narrow
 * widths. The button only starts the action; asking first is the
 * caller's part, for example with a confirm dialog.
 */
export function OrgDangerZone(props: {
  title: string;
  rows: readonly DangerZoneRow[];
}): ReactElement {
  return (
    <section className={section}>
      <div className={header}>
        <AtomText text={props.title} font="label" element="h2" color="danger" />
      </div>
      <ul className={rowList}>
        {props.rows.map((entry) => (
          <li key={entry.title} className={row}>
            <div className={text}>
              <AtomText text={entry.title} font="label" />
              <AtomText text={entry.description} font="body" color="muted" />
            </div>
            {action(entry.action)}
          </li>
        ))}
      </ul>
    </section>
  );
}

function action(props: DangerZoneRow["action"]): ReactElement {
  const state = props.state ?? "enabled";
  return state === "disabled" && props.disabledReason !== undefined ? (
    <AtomTooltip text={props.disabledReason}>
      <AtomButton
        label={props.label}
        appearance="danger"
        state="disabled"
        isFocusableWhenDisabled={true}
      />
    </AtomTooltip>
  ) : (
    <AtomButton
      label={props.label}
      appearance="danger"
      state={state}
      onPress={props.onPress}
    />
  );
}
