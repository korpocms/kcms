import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import {
  type Format,
  useFormat,
} from "../../../../core/i18n/public-api/format";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { AtomToast } from "../../../../design-system/atoms/toast/atom-toast.tsx";
import type { ToastState } from "../../../../design-system/atoms/toast/state/toast-state.ts";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { OrgConfirmDialog } from "../../../../design-system/organisms/confirm-dialog/org-confirm-dialog.tsx";
import { OrgDataSection } from "../../../../design-system/organisms/data-section/org-data-section.tsx";
import { TemplateEmbedded } from "../../../../design-system/templates/embedded/template-embedded.tsx";
import { eventsMessages } from "../messages/events-messages";

/**
 * A feed to subscribe to: its address to copy, and the same address for
 * calendar apps, such as webcal://….
 */
export type FeedLink = {
  readonly url: string;
  readonly subscribeUrl: string;
};

/**
 * The personal feed: shown right after it was created, hidden since a
 * UTC timestamp afterwards, or not created yet.
 */
export type PersonalFeed =
  | { readonly kind: "none" }
  | { readonly kind: "shown"; readonly link: FeedLink }
  | { readonly kind: "hidden"; readonly since: string };

/**
 * What the calendar subscription shows.
 */
export type CalendarFeedsState = {
  readonly feeds:
    | { readonly kind: "loading" }
    | { readonly kind: "failed" }
    | {
        readonly kind: "loaded";
        readonly public: FeedLink;
        readonly personal: PersonalFeed;
      };
  readonly isConfirmingRenewal: boolean;
  readonly notice: "none" | "failed";
  readonly toast:
    | { readonly kind: "none" }
    | {
        readonly kind: "shown";
        readonly key: number;
        readonly change: "copied" | "renewed";
      };
  readonly busy: ButtonState;
};

type Messages = (typeof eventsMessages)["de-DE"];

type Props = {
  state: CalendarFeedsState;
  onCopy: (url: string) => void;
  onRenew: () => void;
  onRenewConfirm: () => void;
  onRenewCancel: () => void;
};

/**
 * The calendar feeds as a section of the host's screen: the personal one
 * with its renewal, the public one, and where subscriptions are fetched
 * from (ADR 038).
 */
export function CalendarFeedsView(props: Props): ReactElement {
  const messages = useMessages(eventsMessages);
  return (
    <TemplateEmbedded
      content={content(props, messages, useFormat())}
      overlay={renewal(props, messages)}
      toast={<AtomToast state={toastState(props.state.toast, messages)} />}
    />
  );
}

function content(props: Props, messages: Messages, format: Format): ReactNode {
  const feeds = props.state.feeds;
  switch (feeds.kind) {
    case "loading":
      return (
        <AtomText text={messages.common.loading} font="body" color="muted" />
      );
    case "failed":
      return <MolNotice tone="danger" text={messages.common.loadFailed} />;
    case "loaded":
      return (
        <>
          {notice(props.state.notice, messages)}
          {personalSection(feeds.personal, props, messages, format)}
          <AtomButton
            label={messages.feeds.renew}
            appearance="secondary"
            state={props.state.busy}
            onPress={props.onRenew}
          />
          {feedSection(
            messages.feeds.public,
            messages.feeds.publicHint,
            feeds.public,
            props,
            messages,
          )}
          <MolNotice tone="info" text={messages.feeds.providers} />
        </>
      );
  }
}

function personalSection(
  personal: PersonalFeed,
  props: Props,
  messages: Messages,
  format: Format,
): ReactNode {
  switch (personal.kind) {
    case "none":
      return null;
    case "shown":
      return feedSection(
        messages.feeds.personal,
        messages.feeds.personalHint,
        personal.link,
        props,
        messages,
      );
    case "hidden":
      return (
        <OrgDataSection
          title={messages.feeds.personal}
          rows={[
            {
              label: messages.feeds.personal,
              value: messages.feeds.personalHidden(
                format.dateTime(new Date(personal.since), "short"),
              ),
            },
          ]}
        />
      );
  }
}

function feedSection(
  title: string,
  hint: string,
  link: FeedLink,
  props: Props,
  messages: Messages,
): ReactNode {
  return (
    <OrgDataSection
      title={title}
      rows={[{ label: hint, value: link.url }]}
      links={[{ label: messages.feeds.open, href: link.subscribeUrl }]}
      action={{
        label: messages.feeds.copy,
        onPress: () => props.onCopy(link.url),
      }}
    />
  );
}

function renewal(props: Props, messages: Messages): ReactNode {
  switch (props.state.isConfirmingRenewal) {
    case false:
      return null;
    case true:
      return (
        <OrgConfirmDialog
          isOpen={true}
          title={messages.feeds.renewTitle}
          description={messages.feeds.renewDescription}
          confirmLabel={messages.feeds.renew}
          cancelLabel={messages.common.cancel}
          confirmState={props.state.busy}
          onConfirm={props.onRenewConfirm}
          onClose={props.onRenewCancel}
        />
      );
  }
}

function notice(
  value: CalendarFeedsState["notice"],
  messages: Messages,
): ReactNode {
  switch (value) {
    case "none":
      return null;
    case "failed":
      return <MolNotice tone="danger" text={messages.common.failed} />;
  }
}

function toastState(
  toast: CalendarFeedsState["toast"],
  messages: Messages,
): ToastState {
  switch (toast.kind) {
    case "none":
      return { status: "none" };
    case "shown":
      return {
        status: "shown",
        key: String(toast.key),
        message: messages.feeds[toast.change],
      };
  }
}
