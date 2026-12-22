import { type ReactElement, useState } from "react";
import { TextField } from "react-aria-components";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomFieldHint } from "../../atoms/field-hint/atom-field-hint.tsx";
import { AtomInput } from "../../atoms/input/atom-input.tsx";
import { AtomLabel } from "../../atoms/label/atom-label.tsx";
import { field, row, value } from "./mol-copy-field.css.ts";

/**
 * A labelled read-only value, such as a link to pass on, with a button
 * that copies it to the clipboard. The value can be selected by hand as
 * well. After copying, the button reads copiedLabel until the value
 * changes; if the browser refuses the clipboard, it keeps copyLabel. The
 * hint describes the value for assistive technology.
 */
export function MolCopyField(props: {
  label: string;
  value: string;
  copyLabel: string;
  copiedLabel: string;
  hint?: string;
}): ReactElement {
  const [copiedValue, setCopiedValue] = useState<string | null>(null);
  const copy = (): void => {
    navigator.clipboard.writeText(props.value).then(
      () => setCopiedValue(props.value),
      () => setCopiedValue(null),
    );
  };
  return (
    <TextField className={field} value={props.value} isReadOnly={true}>
      <AtomLabel text={props.label} />
      <div className={row}>
        <div className={value}>
          <AtomInput />
        </div>
        <AtomButton
          label={
            copiedValue === props.value ? props.copiedLabel : props.copyLabel
          }
          appearance="secondary"
          onPress={copy}
        />
      </div>
      <AtomFieldHint text={props.hint} />
    </TextField>
  );
}
