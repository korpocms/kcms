import type { ReactElement } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import { AtomSelect } from "../../../../design-system/atoms/select/atom-select.tsx";
import { MolFieldGroup } from "../../../../design-system/molecules/field-group/mol-field-group.tsx";
import { MolRadioGroup } from "../../../../design-system/molecules/radio-group/mol-radio-group.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { OrgSortableGroups } from "../../../../design-system/organisms/sortable-groups/org-sortable-groups.tsx";
import { websiteMessages } from "../messages/website-messages";
import type {
  ChoiceControl,
  EditorChange,
  EditorField,
  EntriesChange,
  FieldError,
  FieldResources,
  ListControl,
  NumberControl,
} from "./editor-field";
import { FieldNotices } from "./field-notices";
import { ImageField } from "./image-field";
import { LinkField } from "./link-field";
import { numberOf, numberText } from "./number-input";

type Messages = (typeof websiteMessages)["de-DE"];

/**
 * The control of one field, chosen by the kind the API declares, never by
 * the block it belongs to (ADR 023).
 */
export function BlockField(props: {
  field: EditorField;
  resources: FieldResources;
  onChange: (change: EditorChange) => void;
}): ReactElement {
  const messages = useMessages(websiteMessages);
  const { label, isRequired, error, control } = props.field;
  switch (control.kind) {
    case "text":
      return (
        <MolTextField
          label={label}
          value={control.text}
          isRequired={isRequired}
          error={textError(error, control.maxLength, messages)}
          onChange={(text) => props.onChange({ kind: "text", text })}
        />
      );
    case "richText":
      return (
        <MolTextField
          label={label}
          value={control.text}
          isRequired={isRequired}
          isMultiline
          hint={messages.editor.richTextHint}
          error={textError(error, control.maxLength, messages)}
          onChange={(text) => props.onChange({ kind: "text", text })}
        />
      );
    case "number":
      return (
        <MolTextField
          label={label}
          value={numberText(control.number)}
          isRequired={isRequired}
          inputMode="numeric"
          error={numberError(error, control, messages)}
          onChange={(text) =>
            props.onChange({ kind: "number", number: numberOf(text) })
          }
        />
      );
    case "choice":
      return (
        <ChoiceField
          label={label}
          choice={control}
          error={textError(error, null, messages)}
          onChange={(choice) => props.onChange({ kind: "choice", choice })}
        />
      );
    case "image":
      return (
        <ImageField
          label={label}
          image={control}
          error={error}
          onPick={props.resources.onPickImage}
          onChange={props.onChange}
        />
      );
    case "link":
      return (
        <LinkField
          label={label}
          link={control}
          error={error}
          pages={props.resources.pages}
          onChange={props.onChange}
        />
      );
    case "list":
      return (
        <ListField
          label={label}
          list={control}
          error={error}
          resources={props.resources}
          onChange={props.onChange}
        />
      );
  }
}

/** One of several options, all in view or in a select. */
function ChoiceField(props: {
  label: string;
  choice: ChoiceControl;
  error: string | undefined;
  onChange: (choice: string) => void;
}): ReactElement {
  const { appearance, options, choice } = props.choice;
  switch (appearance) {
    case "radios":
      return (
        <MolRadioGroup
          label={props.label}
          options={options}
          value={choice}
          error={props.error}
          onChange={props.onChange}
        />
      );
    case "select":
      return (
        <>
          <FieldNotices
            texts={[props.error].filter((text) => text !== undefined)}
          />
          <AtomSelect
            label={props.label}
            options={options}
            value={choice}
            onChange={props.onChange}
          />
        </>
      );
  }
}

/** The entries of a list, each with its fields. */
function ListField(props: {
  label: string;
  list: ListControl;
  error: FieldError;
  resources: FieldResources;
  onChange: (change: EditorChange) => void;
}): ReactElement {
  const messages = useMessages(websiteMessages);
  const { list } = props;
  const change = (entries: EntriesChange) =>
    props.onChange({ kind: "list", entries });
  return (
    <MolFieldGroup
      title={props.label}
      fields={
        <>
          <FieldNotices texts={listErrors(props.error, list, messages)} />
          <OrgSortableGroups
            label={props.label}
            emptyText={messages.entries.empty}
            groups={list.entries.map((entry, index) => {
              const title = messages.entries.entry(list.entryLabel, index + 1);
              return {
                id: entry.id,
                title,
                fields: entry.fields.map((field) => (
                  <BlockField
                    key={field.name}
                    field={field}
                    resources={props.resources}
                    onChange={(changed) =>
                      change({
                        kind: "change",
                        id: entry.id,
                        field: field.name,
                        change: changed,
                      })
                    }
                  />
                )),
                moveUpLabel: messages.editor.moveUp(title),
                moveDownLabel: messages.editor.moveDown(title),
                removeLabel: messages.editor.remove(title),
              };
            })}
            onMove={(id, toIndex) => change({ kind: "move", id, toIndex })}
            onRemove={(id) => change({ kind: "remove", id })}
          />
          <AtomButton
            label={messages.entries.add(list.entryLabel)}
            appearance="secondary"
            state={list.addState}
            onPress={() => change({ kind: "add" })}
          />
        </>
      }
    />
  );
}

function listErrors(
  error: FieldError,
  list: ListControl,
  messages: Messages,
): readonly string[] {
  switch (error) {
    case "none":
      return [];
    case "too-few":
      return [messages.fieldErrors.tooFew(list.minEntries)];
    case "too-many":
      return [messages.fieldErrors.tooMany(list.maxEntries)];
    case "required":
    case "too-long":
    case "out-of-range":
    case "refused":
    case "alt-missing":
    case "label-missing":
    case "target-missing":
    case "address-invalid":
      return [messages.fieldErrors.refused];
  }
}

/** What is wrong with a number, or undefined. */
function numberError(
  error: FieldError,
  control: NumberControl,
  messages: Messages,
): string | undefined {
  switch (error) {
    case "none":
      return undefined;
    case "required":
    case "out-of-range":
      return messages.fieldErrors.outOfRange(control.minimum, control.maximum);
    case "too-long":
    case "refused":
    case "alt-missing":
    case "label-missing":
    case "target-missing":
    case "address-invalid":
    case "too-few":
    case "too-many":
      return messages.fieldErrors.refused;
  }
}

/** What is wrong with a text, or undefined. */
export function textError(
  error: FieldError,
  maxLength: number | null,
  messages: Messages,
): string | undefined {
  switch (error) {
    case "none":
      return undefined;
    case "required":
      return messages.fieldErrors.required;
    case "too-long":
      return messages.fieldErrors.tooLong(maxLength);
    case "out-of-range":
    case "refused":
    case "alt-missing":
    case "label-missing":
    case "target-missing":
    case "address-invalid":
    case "too-few":
    case "too-many":
      return messages.fieldErrors.refused;
  }
}
