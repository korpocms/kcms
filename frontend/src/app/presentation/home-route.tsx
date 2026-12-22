import { AtomFilterMenu } from "../../design-system/atoms/filter-menu/atom-filter-menu.tsx";
import { AtomSelect } from "../../design-system/atoms/select/atom-select.tsx";
import { OrgLifeline } from "../../design-system/organisms/lifeline/org-lifeline.tsx";
import { OrgPageHeader } from "../../design-system/organisms/page-header/org-page-header.tsx";
import { TemplateCollection } from "../../design-system/templates/collection/template-collection.tsx";
import { getRouteApi } from "@tanstack/react-router";
import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../core/i18n/public-api/catalog";
import { appMessages } from "./messages/app-messages";
import { type HomeSemester, useHomeTimeline } from "./use-home-timeline";

const shell = getRouteApi("/shell");

/**
 * The start page at /app/, inside the app shell: what happened in the
 * association during a semester on one line, like the Werdegang of a
 * profile.
 */
export function HomeRoute(): ReactElement {
  const { user } = shell.useRouteContext();
  const messages = useMessages(appMessages).home;
  const timeline = useHomeTimeline();
  return (
    <TemplateCollection
      header={
        <OrgPageHeader
          title={messages.title(user.displayName)}
          description={messages.message}
          controls={
            <>
              {semesterSelect(timeline.semester, messages.semester)}
              <AtomFilterMenu {...timeline.filter} />
            </>
          }
        />
      }
      content={
        <OrgLifeline
          title={messages.timeline}
          emptyText={messages.empty}
          entries={timeline.entries}
          now={timeline.now}
          appearance="plain"
        />
      }
    />
  );
}

function semesterSelect(semester: HomeSemester, label: string): ReactNode {
  switch (semester.kind) {
    case "none":
      return null;
    case "chosen":
      return (
        <AtomSelect
          label={label}
          value={semester.id}
          options={semester.options}
          onChange={semester.onChange}
        />
      );
  }
}
