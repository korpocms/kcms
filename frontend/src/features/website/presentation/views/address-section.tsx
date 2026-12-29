import type { ReactElement } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { OrgEditDialog } from "../../../../design-system/organisms/edit-dialog/org-edit-dialog.tsx";
import { OrgItemList } from "../../../../design-system/organisms/item-list/org-item-list.tsx";
import { siteMessages } from "../messages/site-messages";
import { websiteMessages } from "../messages/website-messages";
import { type SlugError, slugErrorText } from "./slug-error";

/** The address of a page and the dialog that changes it. */
export type AddressState = {
  /** The path of the page, such as /haus. */
  readonly address: string;
  /** Hidden for those who may not change what visitors see. */
  readonly change: "hidden" | "enabled";
  readonly dialog:
    | { readonly kind: "closed" }
    | {
        readonly kind: "open";
        readonly slug: string;
        readonly slugError: SlugError;
        /** Whether visitors know the old address, which then leads nowhere. */
        readonly oldAddress: "unknown" | "public";
        readonly notice: "none" | "failed" | "gone";
        readonly saveState: ButtonState;
      };
};

export type AddressActions = {
  onAddressOpen: () => void;
  onAddressClose: () => void;
  onAddressChange: (slug: string) => void;
  onAddressSave: () => void;
};

/**
 * Where the page is, and changing it. Before a published page moves, the
 * dialog says that its old address stops working.
 */
export function AddressSection(
  props: AddressActions & { state: AddressState },
): ReactElement {
  const messages = useMessages(siteMessages).address;
  const { address, change } = props.state;
  return (
    <>
      <OrgItemList
        label={messages.section}
        emptyText={messages.section}
        items={[{ id: address, label: messages.section, detail: address }]}
        action={((): { label: string; onPress: () => void } | undefined => {
          switch (change) {
            case "hidden":
              return undefined;
            case "enabled":
              return { label: messages.change, onPress: props.onAddressOpen };
          }
        })()}
      />
      <AddressDialog {...props} />
    </>
  );
}

function AddressDialog(
  props: AddressActions & { state: AddressState },
): ReactElement | null {
  const messages = useMessages(siteMessages).address;
  const pageMessages = useMessages(websiteMessages);
  const { address, dialog } = props.state;
  switch (dialog.kind) {
    case "closed":
      return null;
    case "open":
      return (
        <OrgEditDialog
          isOpen
          title={messages.title}
          notice={
            <>
              <OldAddress state={dialog.oldAddress} address={address} />
              <Failure notice={dialog.notice} />
            </>
          }
          fields={
            <MolTextField
              label={pageMessages.create.slug}
              value={dialog.slug}
              error={slugErrorText(dialog.slugError, pageMessages)}
              isRequired
              autoComplete="off"
              onChange={props.onAddressChange}
            />
          }
          submitLabel={messages.submit}
          cancelLabel={messages.cancel}
          submitState={dialog.saveState}
          onSubmit={props.onAddressSave}
          onClose={props.onAddressClose}
        />
      );
  }
}

function OldAddress(props: {
  state: "unknown" | "public";
  address: string;
}): ReactElement | null {
  const messages = useMessages(siteMessages).address;
  switch (props.state) {
    case "unknown":
      return null;
    case "public":
      return <MolNotice tone="info" text={messages.published(props.address)} />;
  }
}

function Failure(props: {
  notice: "none" | "failed" | "gone";
}): ReactElement | null {
  const messages = useMessages(siteMessages).address;
  switch (props.notice) {
    case "none":
      return null;
    case "failed":
    case "gone":
      return <MolNotice tone="danger" text={messages[props.notice]} />;
  }
}
