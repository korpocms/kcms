import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { OrgRecordPanel } from "../../../../design-system/organisms/record-panel/org-record-panel.tsx";
import { TemplateEmbedded } from "../../../../design-system/templates/embedded/template-embedded.tsx";
import { membersMessages } from "../messages/members-messages";

type Messages = (typeof membersMessages)["de-DE"]["directory"];

/**
 * The person whose profile is open in a side panel, if any: their ID,
 * their name once it is known, and the profile to show.
 */
export type DirectoryOpenPerson =
  | { readonly kind: "none" }
  | {
      readonly kind: "person";
      readonly memberId: string;
      readonly name:
        | { readonly kind: "listed"; readonly name: string }
        | { readonly kind: "unlisted" };
      readonly profile: ReactNode;
    };

/**
 * A person's profile in a side panel, wherever it opens, which grows
 * into the profile page.
 */
export function PersonPanelView(props: {
  open: DirectoryOpenPerson;
  onClose: () => void;
  onExpand: (memberId: string) => void;
}): ReactElement {
  const messages = useMessages(membersMessages).directory;
  return (
    <TemplateEmbedded
      content={null}
      overlay={panel(props, messages)}
      toast={null}
    />
  );
}

function panel(
  props: Parameters<typeof PersonPanelView>[0],
  messages: Messages,
): ReactNode {
  const open = props.open;
  switch (open.kind) {
    case "none":
      return null;
    case "person":
      return (
        <OrgRecordPanel
          isOpen
          title={personTitle(open.name, messages)}
          recordKey={open.memberId}
          closeLabel={messages.close}
          onClose={props.onClose}
          expand={{
            label: messages.expand,
            onExpand: () => props.onExpand(open.memberId),
          }}
        >
          {open.profile}
        </OrgRecordPanel>
      );
  }
}

// A person opened by address whose name is not known, such as one the
// filter hides, shows the page's title.
function personTitle(
  name: Extract<DirectoryOpenPerson, { kind: "person" }>["name"],
  messages: Messages,
): string {
  switch (name.kind) {
    case "listed":
      return name.name;
    case "unlisted":
      return messages.title;
  }
}
