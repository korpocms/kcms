import { MolRadioGroup } from "../../design-system/molecules/radio-group/mol-radio-group.tsx";
import { TemplateSettings } from "../../design-system/templates/settings/template-settings.tsx";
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

type DevicesMessages = (typeof appMessages)["de-DE"]["settings"]["devices"];

/**
 * The settings of the signed-in user at /app/settings: the theme, which
 * this browser keeps, their personal calendar subscription, and the devices
 * that sync their calendar and, for those who may, the contacts or open the
 * Dateiablage.
 */
export function SettingsRoute(): ReactElement {
  const { colorScheme, user } = shell.useRouteContext();
  const messages = useMessages(appMessages).settings;
  const appearance = messages.appearance;
  return (
    <TemplateSettings
      header={{ title: messages.title }}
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
        {
          title: messages.devices.title,
          description: devicesDescription(user, messages.devices),
          fields: (
            <DevicesSection
              syncsContacts={user.syncsContacts}
              mountsFiles={user.mountsFiles}
            />
          ),
        },
      ]}
    />
  );
}

/** What the devices get: contacts and files only for those who may. */
function devicesDescription(
  user: { readonly syncsContacts: boolean; readonly mountsFiles: boolean },
  messages: DevicesMessages,
): string {
  const synced = syncDescription(user.syncsContacts, messages);
  switch (user.mountsFiles) {
    case true:
      return `${synced} ${messages.files}`;
    case false:
      return synced;
  }
}

function syncDescription(
  syncsContacts: boolean,
  messages: DevicesMessages,
): string {
  switch (syncsContacts) {
    case true:
      return messages.contactsAndCalendar;
    case false:
      return messages.calendar;
  }
}
