import type { ReactElement } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import { AtomSelect } from "../../../../design-system/atoms/select/atom-select.tsx";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { TemplateFeed } from "../../../../design-system/templates/feed/template-feed.tsx";
import { TemplateSettings } from "../../../../design-system/templates/settings/template-settings.tsx";
import { siteMessages } from "../messages/site-messages";
import {
  invalidText,
  type LeaveDialog,
  type SavedToast,
  SiteOverlays,
} from "./site-parts";

export type SiteSettingsForm = {
  readonly homepage:
    | { readonly kind: "no-pages" }
    | {
        readonly kind: "choice";
        /** The chosen page, or empty until one is chosen. */
        readonly pageId: string;
        readonly pages: readonly {
          readonly id: string;
          readonly title: string;
        }[];
        readonly error: "none" | "not-published";
        /** Whether the choice can still stay open: until a homepage is chosen. */
        readonly none: "offered" | "gone";
      };
  readonly contactEmail: string;
  readonly contactEmailError: "none" | "invalid";
  readonly notice: "none" | "save-failed";
  readonly saveState: ButtonState;
};

/** What the settings of the public site show. */
export type SiteSettingsState = {
  readonly content:
    | { readonly kind: "loading" }
    | { readonly kind: "failed" }
    | { readonly kind: "loaded"; readonly form: SiteSettingsForm };
  readonly leaveDialog: LeaveDialog;
  readonly toast: SavedToast;
};

/**
 * The settings of the public site: which page is the homepage, and who
 * gets the messages of the contact form.
 */
export function SiteSettingsView(props: {
  state: SiteSettingsState;
  onHomepageChange: (pageId: string) => void;
  onContactEmailChange: (address: string) => void;
  onSave: () => void;
  onLeave: () => void;
  onStay: () => void;
  onBack: () => void;
}): ReactElement {
  const messages = useMessages(siteMessages);
  const { content } = props.state;
  const header = {
    title: messages.settings.title,
    back: { label: messages.back, onPress: props.onBack },
  };
  switch (content.kind) {
    case "loading":
      return (
        <TemplateFeed
          header={header}
          content={
            <AtomText
              text={messages.settings.loading}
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
          content={<MolNotice tone="danger" text={messages.settings.failed} />}
        />
      );
    case "loaded":
      return (
        <TemplateSettings
          header={{
            ...header,
            primaryAction: {
              label: messages.save,
              onPress: props.onSave,
              state: content.form.saveState,
            },
          }}
          sections={[
            {
              title: messages.settings.homepage,
              description: messages.settings.homepageDescription,
              fields: (
                <>
                  <SaveNotice notice={content.form.notice} />
                  <Homepage
                    homepage={content.form.homepage}
                    onChange={props.onHomepageChange}
                  />
                </>
              ),
            },
            {
              title: messages.settings.contact,
              description: messages.settings.contactDescription,
              fields: (
                <>
                  <MolTextField
                    label={messages.settings.contactEmail}
                    value={content.form.contactEmail}
                    type="email"
                    autoComplete="off"
                    error={invalidText(
                      content.form.contactEmailError,
                      messages.settings.contactEmailInvalid,
                    )}
                    onChange={props.onContactEmailChange}
                  />
                  <SiteOverlays {...props} {...props.state} />
                </>
              ),
            },
          ]}
        />
      );
  }
}

function SaveNotice(props: {
  notice: SiteSettingsForm["notice"];
}): ReactElement | null {
  const messages = useMessages(siteMessages);
  switch (props.notice) {
    case "none":
      return null;
    case "save-failed":
      return <MolNotice tone="danger" text={messages.saveFailed} />;
  }
}

function Homepage(props: {
  homepage: SiteSettingsForm["homepage"];
  onChange: (pageId: string) => void;
}): ReactElement {
  const messages = useMessages(siteMessages).settings;
  const { homepage } = props;
  switch (homepage.kind) {
    case "no-pages":
      return (
        <AtomText text={messages.homepageNoPages} font="body" color="muted" />
      );
    case "choice":
      return (
        <>
          <HomepageError error={homepage.error} />
          <AtomSelect
            label={messages.homepage}
            value={homepage.pageId}
            options={[
              ...noneOption(homepage.none, messages.homepageNone),
              ...homepage.pages.map((page) => ({
                value: page.id,
                label: page.title,
              })),
            ]}
            onChange={props.onChange}
          />
        </>
      );
  }
}

function HomepageError(props: {
  error: "none" | "not-published";
}): ReactElement | null {
  const messages = useMessages(siteMessages).settings;
  switch (props.error) {
    case "none":
      return null;
    case "not-published":
      return <MolNotice tone="danger" text={messages.homepageNotPublished} />;
  }
}

function noneOption(
  none: "offered" | "gone",
  label: string,
): readonly { readonly value: string; readonly label: string }[] {
  switch (none) {
    case "offered":
      return [{ value: "", label }];
    case "gone":
      return [];
  }
}
