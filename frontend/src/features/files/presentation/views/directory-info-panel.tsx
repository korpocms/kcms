import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import {
  type Format,
  useFormat,
} from "../../../../core/i18n/public-api/format";
import type { BadgeToneRole } from "../../../../design-system/atoms/badge/roles/badge-tone-role.ts";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import type { MenuAction } from "../../../../design-system/atoms/menu/atom-menu.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolSearchField } from "../../../../design-system/molecules/search-field/mol-search-field.tsx";
import { OrgDataSection } from "../../../../design-system/organisms/data-section/org-data-section.tsx";
import {
  OrgRecordPanel,
  type RecordPanelAction,
} from "../../../../design-system/organisms/record-panel/org-record-panel.tsx";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { OrgEditDialog } from "../../../../design-system/organisms/edit-dialog/org-edit-dialog.tsx";
import {
  type ItemListItem,
  OrgItemList,
} from "../../../../design-system/organisms/item-list/org-item-list.tsx";
import {
  type NameListItem,
  OrgNameList,
} from "../../../../design-system/organisms/name-list/org-name-list.tsx";
import { directoryInfoMessages } from "../messages/directory-info-messages";
import { filesMessages } from "../messages/files-messages";
import { fileSize } from "./file-size";

/**
 * The group of a grant: a position or a status with its name and kind,
 * one that is archived and can no longer be chosen, or a stale one that
 * no longer exists.
 */
export type GrantGroupItem =
  | {
      readonly kind: "known" | "archived";
      readonly name: string;
      readonly groupKind: string;
    }
  | { readonly kind: "stale" };

/**
 * A group's access as the panel shows it.
 */
export type GrantItem = {
  readonly ref: string;
  readonly group: GrantGroupItem;
  readonly level: "read" | "write";
};

/**
 * A group the access editor offers to add.
 */
export type GroupOptionItem = {
  readonly ref: string;
  readonly name: string;
  readonly kind: string;
};

/**
 * Why saving the access failed: a group no longer exists, the directory
 * is gone, the installation is paused for an update, or another error.
 */
export type GrantsProblem =
  | "none"
  | "unknownGroup"
  | "gone"
  | "maintenance"
  | "failed";

/**
 * The side panel of a directory: its name, where it is (an Ablage, or a
 * directory in its parent), its access and details, and, while open, the
 * access editor with the grants being edited and the groups the search
 * found. Dates are UTC timestamps.
 */
export type DirectoryInfoState = {
  readonly id: string;
  readonly name: string;
  readonly location:
    | { readonly kind: "root" }
    | { readonly kind: "directory"; readonly parent: string };
  readonly content:
    | { readonly kind: "loading" }
    | { readonly kind: "failed" }
    | {
        readonly kind: "loaded";
        readonly grants: readonly GrantItem[];
        readonly edit: "allowed" | "denied";
        readonly files: number;
        readonly directories: number;
        readonly size: number;
        readonly createdAt: string;
        readonly createdBy: string;
        readonly updatedAt: string;
        readonly updatedBy: string;
      };
  readonly editor:
    | { readonly kind: "closed" }
    | {
        readonly kind: "open";
        readonly grants: readonly GrantItem[];
        readonly query: string;
        readonly results:
          | { readonly kind: "loading" }
          | { readonly kind: "failed" }
          | {
              readonly kind: "loaded";
              readonly options: readonly GroupOptionItem[];
            };
        readonly problem: GrantsProblem;
        readonly busy: ButtonState;
      };
};

/**
 * The side panel with what it does.
 */
export type DirectoryInfoProps = {
  readonly state: DirectoryInfoState;
  readonly onClose: () => void;
  readonly onEdit: () => void;
  readonly onEditorClose: () => void;
  readonly onSave: () => void;
  readonly onLevelChange: (ref: string, level: "read" | "write") => void;
  readonly onRemove: (ref: string) => void;
  readonly onAdd: (ref: string) => void;
  readonly onQueryChange: (query: string) => void;
};

type Messages = (typeof directoryInfoMessages)["de-DE"];

type FilesMessages = (typeof filesMessages)["de-DE"];

type OpenEditor = Extract<DirectoryInfoState["editor"], { kind: "open" }>;

/**
 * The record "Ordnerinfo": who has access to the directory and what it
 * holds, and for those who may change the access, the editor over it
 * that adds and removes positions and statuses and sets their level.
 */
export function DirectoryInfoPanel(props: DirectoryInfoProps): ReactElement {
  const messages = useMessages(directoryInfoMessages);
  const sizes = useMessages(filesMessages);
  const format = useFormat();
  const editor = props.state.editor;
  const description = location(props.state, messages);
  return (
    <>
      <OrgRecordPanel
        isOpen={true}
        title={props.state.name}
        description={description}
        leading={{ kind: "glyph", glyph: glyphs.folder }}
        recordKey={props.state.id}
        closeLabel={messages.close}
        onClose={props.onClose}
        primaryAction={editAction(props.state.content, props, messages)}
      >
        {content(props, messages, sizes, format)}
      </OrgRecordPanel>
      {editorDialog(editor, description, props, messages)}
    </>
  );
}

function editorDialog(
  editor: DirectoryInfoState["editor"],
  description: string,
  props: DirectoryInfoProps,
  messages: Messages,
): ReactNode {
  switch (editor.kind) {
    case "closed":
      return null;
    case "open":
      return (
        <OrgEditDialog
          isOpen={true}
          presentation="side-panel"
          title={messages.editor.title(props.state.name)}
          description={description}
          notice={grantsNotice(editor.problem, messages)}
          fields={editorFields(editor, props, messages)}
          submitLabel={messages.editor.save}
          cancelLabel={messages.editor.cancel}
          submitState={editor.busy}
          onSubmit={props.onSave}
          onClose={props.onEditorClose}
        />
      );
  }
}

function location(state: DirectoryInfoState, messages: Messages): string {
  switch (state.location.kind) {
    case "root":
      return messages.root;
    case "directory":
      return messages.inParent(state.location.parent);
  }
}

function note(state: DirectoryInfoState, messages: Messages): string {
  switch (state.location.kind) {
    case "root":
      return messages.access.rootNote;
    case "directory":
      return messages.access.note(state.location.parent);
  }
}

function content(
  props: DirectoryInfoProps,
  messages: Messages,
  sizes: FilesMessages,
  format: Format,
): ReactNode {
  const content = props.state.content;
  switch (content.kind) {
    case "loading":
      return (
        <OrgNameList
          title={messages.access.title}
          items={[]}
          emptyText={messages.access.empty}
          loadingLabel={messages.loading}
        />
      );
    case "failed":
      return <MolNotice tone="danger" text={messages.loadFailed} />;
    case "loaded":
      return (
        <>
          <OrgNameList
            title={messages.access.title}
            description={note(props.state, messages)}
            items={content.grants.map((grant) => grantName(grant, messages))}
            emptyText={messages.access.empty}
          />
          <OrgDataSection
            title={messages.details.title}
            rows={[
              {
                label: messages.details.contents,
                value: messages.details.summary(
                  content.files,
                  format.number(content.files),
                  format.number(content.directories),
                  fileSize(content.size, sizes, format),
                ),
              },
              {
                label: messages.details.updated,
                value: messages.details.by(
                  format.date(new Date(content.updatedAt), "short"),
                  content.updatedBy,
                ),
              },
              {
                label: messages.details.created,
                value: messages.details.by(
                  format.date(new Date(content.createdAt), "short"),
                  content.createdBy,
                ),
              },
            ]}
          />
        </>
      );
  }
}

/** Changing the access is offered once it is known to be allowed. */
function editAction(
  content: DirectoryInfoState["content"],
  props: DirectoryInfoProps,
  messages: Messages,
): RecordPanelAction | undefined {
  switch (content.kind) {
    case "loading":
    case "failed":
      return undefined;
    case "loaded":
      switch (content.edit) {
        case "allowed":
          return { label: messages.access.edit, onPress: props.onEdit };
        case "denied":
          return undefined;
      }
  }
}

function grantName(grant: GrantItem, messages: Messages): NameListItem {
  const level = levelLabel(grant.level, messages);
  switch (grant.group.kind) {
    case "known":
      return {
        name: grant.group.name,
        detail: messages.access.detail(grant.group.groupKind, level),
      };
    case "archived":
      return {
        name: grant.group.name,
        detail: messages.access.archivedDetail(grant.group.groupKind, level),
      };
    case "stale":
      return { name: messages.access.stale, detail: level };
  }
}

function groupName(group: GrantGroupItem, messages: Messages): string {
  switch (group.kind) {
    case "known":
    case "archived":
      return group.name;
    case "stale":
      return messages.access.stale;
  }
}

function groupDetail(
  group: GrantGroupItem,
  messages: Messages,
): string | undefined {
  switch (group.kind) {
    case "known":
      return group.groupKind;
    case "archived":
      return messages.access.archivedKind(group.groupKind);
    case "stale":
      return undefined;
  }
}

function levelLabel(level: "read" | "write", messages: Messages): string {
  switch (level) {
    case "read":
      return messages.access.read;
    case "write":
      return messages.access.write;
  }
}

function levelTone(level: "read" | "write"): BadgeToneRole {
  switch (level) {
    case "read":
      return "neutral";
    case "write":
      return "primary";
  }
}

function editorFields(
  editor: OpenEditor,
  props: DirectoryInfoProps,
  messages: Messages,
): ReactNode {
  return (
    <>
      <OrgItemList
        label={messages.editor.granted}
        emptyText={messages.access.empty}
        items={editor.grants.map((grant) => editorItem(grant, props, messages))}
      />
      <MolSearchField
        label={messages.editor.search}
        value={editor.query}
        onChange={props.onQueryChange}
      />
      {results(editor, props, messages)}
    </>
  );
}

function editorItem(
  grant: GrantItem,
  props: DirectoryInfoProps,
  messages: Messages,
): ItemListItem {
  return {
    id: grant.ref,
    label: groupName(grant.group, messages),
    detail: groupDetail(grant.group, messages),
    badges: [
      {
        label: levelLabel(grant.level, messages),
        tone: levelTone(grant.level),
      },
    ],
    actions: {
      label: messages.editor.actions(groupName(grant.group, messages)),
      groups: grantActions(grant, props, messages),
    },
  };
}

function grantActions(
  grant: GrantItem,
  props: DirectoryInfoProps,
  messages: Messages,
): readonly (readonly MenuAction[])[] {
  const levels: readonly ("read" | "write")[] = ["read", "write"];
  return [
    levels.map((level) => ({
      id: level,
      label: levelLabel(level, messages),
      isDisabled: level === grant.level,
      onAction: () => props.onLevelChange(grant.ref, level),
    })),
    [
      {
        id: "remove",
        label: messages.editor.remove,
        appearance: "danger",
        onAction: () => props.onRemove(grant.ref),
      },
    ],
  ];
}

function results(
  editor: OpenEditor,
  props: DirectoryInfoProps,
  messages: Messages,
): ReactNode {
  const results = editor.results;
  switch (results.kind) {
    case "loading":
      return (
        <OrgItemList
          label={messages.editor.results}
          items={[]}
          emptyText={messages.editor.noResults}
          loadingLabel={messages.editor.searching}
        />
      );
    case "failed":
      return <MolNotice tone="danger" text={messages.editor.searchFailed} />;
    case "loaded": {
      const granted = new Set(editor.grants.map((grant) => grant.ref));
      return (
        <OrgItemList
          label={messages.editor.results}
          items={results.options
            .filter((option) => !granted.has(option.ref))
            .map((option) => ({
              id: option.ref,
              label: option.name,
              detail: option.kind,
            }))}
          emptyText={messages.editor.noResults}
          action={{ label: messages.editor.add, onPress: props.onAdd }}
        />
      );
    }
  }
}

function grantsNotice(problem: GrantsProblem, messages: Messages): ReactNode {
  switch (problem) {
    case "none":
      return null;
    case "unknownGroup":
      return <MolNotice tone="danger" text={messages.editor.unknownGroup} />;
    case "gone":
      return <MolNotice tone="danger" text={messages.editor.gone} />;
    case "maintenance":
      return <MolNotice tone="danger" text={messages.editor.maintenance} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.editor.failed} />;
  }
}
