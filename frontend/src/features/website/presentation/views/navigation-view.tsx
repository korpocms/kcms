import type { ReactElement } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import { AtomMenu } from "../../../../design-system/atoms/menu/atom-menu.tsx";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { OrgSortableGroups } from "../../../../design-system/organisms/sortable-groups/org-sortable-groups.tsx";
import { TemplateFeed } from "../../../../design-system/templates/feed/template-feed.tsx";
import { siteMessages } from "../messages/site-messages";
import {
  invalidText,
  type LeaveDialog,
  type SavedToast,
  SiteOverlays,
} from "./site-parts";

/** An entry in the editor, with what is wrong with it. */
export type NavigationRow = {
  /** Stays with the entry while it moves. */
  readonly id: string;
  readonly label: string;
  readonly labelError: "none" | "invalid";
  readonly target:
    | {
        /** A draft is not shown to visitors yet. */
        readonly kind: "published" | "draft";
        readonly title: string;
        readonly address: string;
      }
    | { readonly kind: "missing" }
    | {
        readonly kind: "external";
        readonly url: string;
        readonly urlError: "none" | "invalid";
      };
};

export type NavigationForm = {
  readonly entries: readonly NavigationRow[];
  /** The pages an entry can be added for. */
  readonly pages: readonly { readonly id: string; readonly title: string }[];
  readonly add: "enabled" | "full";
  readonly notice: "none" | "rejected" | "save-failed";
  readonly saveState: ButtonState;
};

/** What the editor of the navigation shows. */
export type NavigationState = {
  readonly content:
    | { readonly kind: "loading" }
    | { readonly kind: "failed" }
    | { readonly kind: "loaded"; readonly form: NavigationForm };
  readonly leaveDialog: LeaveDialog;
  readonly toast: SavedToast;
};

type Actions = {
  onLabelChange: (id: string, label: string) => void;
  onUrlChange: (id: string, url: string) => void;
  onAddPage: (pageId: string) => void;
  onAddExternal: () => void;
  onMove: (id: string, toIndex: number) => void;
  onRemove: (id: string) => void;
  onSave: () => void;
  onLeave: () => void;
  onStay: () => void;
  onBack: () => void;
};

/**
 * The entries of the navigation in their order. An entry is added for a
 * page or an external address, and its text can differ from the title.
 */
export function NavigationView(
  props: Actions & { state: NavigationState },
): ReactElement {
  const messages = useMessages(siteMessages);
  const { content } = props.state;
  const header = {
    title: messages.navigation.title,
    description: messages.navigation.description,
    back: { label: messages.back, onPress: props.onBack },
  };
  switch (content.kind) {
    case "loading":
      return (
        <TemplateFeed
          header={header}
          content={
            <AtomText
              text={messages.navigation.loading}
              font="body"
              color="muted"
            />
          }
        />
      );
    case "failed":
      return (
        <TemplateFeed
          header={header}
          content={
            <MolNotice tone="danger" text={messages.navigation.failed} />
          }
        />
      );
    case "loaded":
      return (
        <TemplateFeed
          header={{
            ...header,
            primaryAction: {
              label: messages.save,
              onPress: props.onSave,
              state: content.form.saveState,
            },
          }}
          content={
            <>
              <Notice notice={content.form.notice} />
              <Entries {...props} form={content.form} />
              <SiteOverlays {...props} {...props.state} />
            </>
          }
        />
      );
  }
}

function Notice(props: {
  notice: NavigationForm["notice"];
}): ReactElement | null {
  const messages = useMessages(siteMessages);
  switch (props.notice) {
    case "none":
      return null;
    case "rejected":
      return <MolNotice tone="danger" text={messages.navigation.rejected} />;
    case "save-failed":
      return <MolNotice tone="danger" text={messages.saveFailed} />;
  }
}

function Entries(props: Actions & { form: NavigationForm }): ReactElement {
  const messages = useMessages(siteMessages).navigation;
  const isFull = props.form.add === "full";
  return (
    <>
      <OrgSortableGroups
        label={messages.entries}
        emptyText={messages.empty}
        groups={props.form.entries.map((entry, index) => {
          const title = messages.entry(entry.label, index + 1);
          return {
            id: entry.id,
            title,
            fields: <EntryFields {...props} entry={entry} />,
            moveUpLabel: messages.moveUp(title),
            moveDownLabel: messages.moveDown(title),
            removeLabel: messages.remove(title),
          };
        })}
        onMove={props.onMove}
        onRemove={props.onRemove}
      />
      <AtomMenu
        label={messages.add}
        appearance="button"
        groups={[
          props.form.pages.map((page) => ({
            id: page.id,
            label: page.title,
            isDisabled: isFull,
            onAction: () => props.onAddPage(page.id),
          })),
          [
            {
              id: "external",
              label: messages.external,
              isDisabled: isFull,
              onAction: props.onAddExternal,
            },
          ],
        ].filter((group) => group.length > 0)}
      />
    </>
  );
}

function EntryFields(props: Actions & { entry: NavigationRow }): ReactElement {
  const messages = useMessages(siteMessages).navigation;
  const { entry } = props;
  return (
    <>
      <MolTextField
        label={messages.label}
        value={entry.label}
        error={invalidText(entry.labelError, messages.labelInvalid)}
        isRequired
        autoComplete="off"
        onChange={(label) => props.onLabelChange(entry.id, label)}
      />
      <Target {...props} />
    </>
  );
}

function Target(props: Actions & { entry: NavigationRow }): ReactElement {
  const messages = useMessages(siteMessages).navigation;
  const { id, target } = props.entry;
  const muted = (text: string) => (
    <AtomText text={text} font="body-small" color="muted" element="p" />
  );
  switch (target.kind) {
    case "published":
      return muted(messages.page(target.title, target.address));
    case "draft":
      return muted(messages.draft(target.title));
    case "missing":
      return <MolNotice tone="danger" text={messages.missing} />;
    case "external":
      return (
        <MolTextField
          label={messages.url}
          value={target.url}
          error={invalidText(target.urlError, messages.urlInvalid)}
          isRequired
          autoComplete="off"
          onChange={(url) => props.onUrlChange(id, url)}
        />
      );
  }
}
