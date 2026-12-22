import { MolRadioGroup } from "../../design-system/molecules/radio-group/mol-radio-group.tsx";
import { OrgPageHeader } from "../../design-system/organisms/page-header/org-page-header.tsx";
import { TemplateSettings } from "../../design-system/templates/settings/template-settings.tsx";
import { getRouteApi } from "@tanstack/react-router";
import type { ReactElement } from "react";
import type { TemplateSettingsSection } from "../../design-system/templates/settings/template-settings.tsx";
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
 * The settings at /app/settings: the theme, which this browser keeps,
 * and the calendar subscription for users who may see events.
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
        ...calendarSection(user.viewsEvents, messages.calendar),
      ]}
    />
  );
}

function calendarSection(
  viewsEvents: boolean,
  messages: { readonly title: string; readonly description: string },
): readonly TemplateSettingsSection[] {
  switch (viewsEvents) {
    case false:
      return [];
    case true:
      return [
        {
          title: messages.title,
          description: messages.description,
          fields: <CalendarFeedsSection />,
        },
      ];
  }
}
