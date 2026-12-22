import { AtomSelect } from "../../design-system/atoms/select/atom-select.tsx";
import { OrgPageHeader } from "../../design-system/organisms/page-header/org-page-header.tsx";
import { OrgTimeline } from "../../design-system/organisms/timeline/org-timeline.tsx";
import { TemplateCollection } from "../../design-system/templates/collection/template-collection.tsx";
import { getRouteApi } from "@tanstack/react-router";
import { type ReactElement, useState } from "react";
import { useMessages } from "../../core/i18n/public-api/catalog";
import { mockSemesters, mockTimeline } from "./home-mock";
import { appMessages } from "./messages/app-messages";

const shell = getRouteApi("/shell");

/**
 * The start page at /app/, inside the app shell: the events and birthdays
 * of a semester on a timeline. Its entries are mocked for now.
 */
export function HomeRoute(): ReactElement {
  const { user } = shell.useRouteContext();
  const messages = useMessages(appMessages).home;
  const [semester, setSemester] = useState<string>(mockSemesters[0].value);
  return (
    <TemplateCollection
      header={
        <OrgPageHeader
          title={messages.title(user.displayName)}
          description={messages.message}
        />
      }
      toolbar={
        <AtomSelect
          label={messages.semester}
          value={semester}
          options={mockSemesters}
          onChange={setSemester}
        />
      }
      content={
        <OrgTimeline
          label={messages.timeline}
          entries={mockTimeline(messages)}
        />
      }
    />
  );
}
