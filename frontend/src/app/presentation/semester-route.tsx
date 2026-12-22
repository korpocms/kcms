import { useNavigate, useParams } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { useMessages } from "../../core/i18n/public-api/catalog";
import { OrgDataSection } from "../../design-system/organisms/data-section/org-data-section.tsx";
import { OrgLifeline } from "../../design-system/organisms/lifeline/org-lifeline.tsx";
import { OrgPageHeader } from "../../design-system/organisms/page-header/org-page-header.tsx";
import { OrgPersonGrid } from "../../design-system/organisms/person-grid/org-person-grid.tsx";
import type { PersonGridGroup } from "../../design-system/organisms/person-grid/org-person-grid.tsx";
import { OrgStickyAside } from "../../design-system/organisms/sticky-aside/org-sticky-aside.tsx";
import { TemplateFeed } from "../../design-system/templates/feed/template-feed.tsx";
import type { SemesterOffices } from "../../features/semesters/presentation/entry/use-semester-chargen";
import { appMessages } from "./messages/app-messages";
import { ProblemPage } from "./problem-page";
import { useSemesterLookup, useSemesterPage } from "./use-home-timeline";

/**
 * The page of one semester at /app/semesters/<id>: who held its Chargen
 * and Ämter beside its status changes and new Leib relations. A missing
 * semester and one the user may not see show "Seite nicht gefunden".
 */
export function SemesterRoute(): ReactElement | null {
  const { semesterId } = useParams({ from: "/shell/semesters/$semesterId" });
  const navigate = useNavigate();
  const lookup = useSemesterLookup(semesterId);
  switch (lookup.kind) {
    case "missing":
      return (
        <ProblemPage
          problem="not-found"
          onAction={() => {
            void navigate({ to: "/" });
          }}
        />
      );
    case "loading":
      return null;
    case "found":
      return (
        <SemesterPage
          semester={lookup.semester}
          nextStartsOn={lookup.nextStartsOn}
        />
      );
  }
}

function SemesterPage(props: {
  semester: SemesterOffices;
  nextStartsOn: string | undefined;
}): ReactElement {
  const messages = useMessages(appMessages).semester;
  const page = useSemesterPage(props.semester, props.nextStartsOn);
  return (
    <TemplateFeed
      header={
        <OrgPageHeader title={page.title} description={page.description} />
      }
      content={
        <OrgStickyAside
          content={
            <OrgLifeline
              title={messages.timeline}
              emptyText={messages.empty}
              entries={page.entries}
              now={page.now}
              appearance="plain"
            />
          }
          aside={
            <>
              <Offices
                title={messages.chargen}
                group={page.chargen}
                emptyText={messages.noChargen}
              />
              <Offices
                title={messages.aemter}
                group={page.aemter}
                emptyText={messages.noAemter}
              />
            </>
          }
        />
      }
    />
  );
}

function Offices(props: {
  title: string;
  group: PersonGridGroup;
  emptyText: string;
}): ReactElement {
  return (
    <OrgDataSection
      title={props.title}
      rows={[]}
      content={
        <OrgPersonGrid
          label={props.title}
          groups={[props.group]}
          emptyText={props.emptyText}
          layout="list"
        />
      }
    />
  );
}
