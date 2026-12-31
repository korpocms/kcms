import type { ReactElement, ReactNode } from "react";
import { useDatePageViewModel } from "../view-models/use-date-page-view-model";
import { DatePanelView } from "../views/date-panel-view";
import { useChargierenFacade } from "./chargieren-facade-context";
import type { UseHostMark } from "./host-mark";

/**
 * The Chargiertermin with the slug in a side panel, with the actions that
 * change it for those who manage Chargiertermine; nothing while slug is
 * undefined. dateHref is the address of its page, which onOpenPage opens.
 * useHostMark is a hook that adds what the register knows about its host;
 * it is called on every render. memberHref is the address of a
 * participant's page, null for a user who may not see it. The panel closes
 * once the Chargiertermin is deleted.
 */
export function DatePanel(props: {
  slug: string | undefined;
  dateHref: (slug: string) => string;
  useHostMark: UseHostMark;
  memberHref: ((memberId: string) => string) | null;
  onClose: () => void;
  onOpenPage: (slug: string) => void;
}): ReactNode {
  const slug = props.slug;
  // The key drops the dialogs and the notice of the one shown before.
  return slug === undefined ? null : (
    <OpenDatePanel
      key={slug}
      slug={slug}
      href={props.dateHref(slug)}
      useHostMark={props.useHostMark}
      memberHref={props.memberHref}
      onClose={props.onClose}
      onOpenPage={() => props.onOpenPage(slug)}
    />
  );
}

function OpenDatePanel(props: {
  slug: string;
  href: string;
  useHostMark: UseHostMark;
  memberHref: ((memberId: string) => string) | null;
  onClose: () => void;
  onOpenPage: () => void;
}): ReactElement {
  const viewModel = useDatePageViewModel(
    useChargierenFacade(),
    props.slug,
    props.onClose,
    props.useHostMark,
    props.memberHref,
  );
  return (
    <DatePanelView
      // One the list shows can only be missing if it was just deleted.
      {...(viewModel === "missing" ? MISSING : viewModel)}
      href={props.href}
      onClose={props.onClose}
      onOpenPage={props.onOpenPage}
    />
  );
}

const nothing = (): void => {};

const MISSING = {
  state: { kind: "failed" },
  hostMark: { kind: "plain" },
  management: { kind: "none" },
  participation: {
    state: { kind: "none" },
    onSignUp: nothing,
    onSignOff: nothing,
    onRemove: nothing,
    onAdd: nothing,
    onQueryChange: nothing,
    onChosenChange: nothing,
    onSubmit: nothing,
    onClose: nothing,
  },
  onEdit: nothing,
  onDelete: nothing,
  onFormChange: nothing,
  onDialogSubmit: nothing,
  onDialogClose: nothing,
} as const;
