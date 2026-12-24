import { MolRadioGroup } from "../../design-system/molecules/radio-group/mol-radio-group.tsx";
import { OrgPageHeader } from "../../design-system/organisms/page-header/org-page-header.tsx";
import {
  TemplateSettings,
  type TemplateSettingsSection,
} from "../../design-system/templates/settings/template-settings.tsx";
import { getRouteApi } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { DevicesSection } from "../../features/access/presentation/entry/devices-section";
import { CalendarFeedsSection } from "../../features/events/presentation/entry/calendar-feeds-section";
import { useMessages } from "../../core/i18n/public-api/catalog";
import {
  colorSchemeOptions,
  parseColorScheme,
  useColorScheme,
} from "./color-scheme";
import { appMessages } from "./messages/app-messages";

const shell = getRouteApi("/shell");

/**
 * The settings of the signed-in user at /app/settings: the theme, which
 * this browser keeps, their personal calendar subscription, and, for those
 * who may sync contacts, their devices.
 */
export function SettingsRoute(): ReactElement {
  const { colorScheme, user } = shell.useRouteContext();
  const messages = useMessages(appMessages).settings;
  const appearance = messages.appearance;
  return (
    <TemplateSettings
      header={
        <OrgPageHeader
          title={messages.title}
          description={messages.description}
        />
      }
      sections={[
        {
          title: appearance.title,
          description: appearance.description,
          fields: (
            <MolRadioGroup
              label={appearance.label}
              options={colorSchemeOptions(appearance)}
              value={useColorScheme(colorScheme)}
              onChange={(value) => {
                colorScheme.set(parseColorScheme(value));
              }}
            />
          ),
        },
        {
          title: messages.calendar.title,
          description: messages.calendar.description,
          fields: <CalendarFeedsSection />,
        },
        ...contactsSections(user.syncsContacts, messages.contacts),
      ]}
    />
  );
}

/** The devices that sync contacts, only for those who may. */
function contactsSections(
  isAllowed: boolean,
  messages: { title: string; description: string },
): readonly TemplateSettingsSection[] {
  switch (isAllowed) {
    case true:
      return [
        {
          title: messages.title,
          description: messages.description,
          fields: <DevicesSection />,
        },
      ];
    case false:
      return [];
  }
}
