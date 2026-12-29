import type { ReactElement } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { OrgRecordPanel } from "../../../../design-system/organisms/record-panel/org-record-panel.tsx";
import { websiteMessages } from "../messages/website-messages";
import { BlockField } from "./block-field";
import type { EditorChange, EditorField, FieldResources } from "./editor-field";

/** A block whose type is known, with its fields. */
export type KnownBlock = {
  readonly kind: "known";
  readonly id: string;
  /** Its place on the page, counted from one. */
  readonly position: number;
  readonly label: string;
  /** Its first text, to tell it from others of its type. */
  readonly summary: string | undefined;
  /** Whether something in it keeps the page from being saved. */
  readonly check: "fine" | "flawed";
  readonly refused: "yes" | "no";
  readonly fields: readonly EditorField[];
};

/**
 * The fields of one block beside the page. What is typed counts for the
 * page at once and is saved with it, so the panel only closes.
 */
export function BlockPanel(
  props: FieldResources & {
    block: KnownBlock;
    title: string;
    onValueChange: (
      blockId: string,
      field: string,
      change: EditorChange,
    ) => void;
    onClose: () => void;
  },
): ReactElement {
  const messages = useMessages(websiteMessages).editor;
  const { block } = props;
  return (
    <OrgRecordPanel
      isOpen
      title={props.title}
      recordKey={block.id}
      closeLabel={messages.closeBlock}
      onClose={props.onClose}
      primaryAction={{ label: messages.done, onPress: props.onClose }}
    >
      <Refusal refused={block.refused} />
      {block.fields.map((entry) => (
        <BlockField
          key={entry.name}
          field={entry}
          resources={props}
          onChange={(change) =>
            props.onValueChange(block.id, entry.name, change)
          }
        />
      ))}
    </OrgRecordPanel>
  );
}

function Refusal(props: {
  refused: KnownBlock["refused"];
}): ReactElement | null {
  const messages = useMessages(websiteMessages);
  switch (props.refused) {
    case "no":
      return null;
    case "yes":
      return <MolNotice tone="danger" text={messages.editor.blockRefused} />;
  }
}
