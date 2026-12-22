import { AtomFilterMenu } from "../../design-system/atoms/filter-menu/atom-filter-menu.tsx";
import { OrgDataSection } from "../../design-system/organisms/data-section/org-data-section.tsx";
import { OrgEndlessScroll } from "../../design-system/organisms/endless-scroll/org-endless-scroll.tsx";
import { OrgLifeline } from "../../design-system/organisms/lifeline/org-lifeline.tsx";
import { OrgPersonGrid } from "../../design-system/organisms/person-grid/org-person-grid.tsx";
import { OrgPageHeader } from "../../design-system/organisms/page-header/org-page-header.tsx";
import { OrgStickyAside } from "../../design-system/organisms/sticky-aside/org-sticky-aside.tsx";
import { TemplateFeed } from "../../design-system/templates/feed/template-feed.tsx";
import { getRouteApi } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { useMessages } from "../../core/i18n/public-api/catalog";
import { appMessages } from "./messages/app-messages";
import {
  type HomeSection,
  type SemesterPeriod,
  type Source,
  useHomeTimeline,
  useSectionTimeline,
  useSemesterCard,
} from "./use-home-timeline";

const shell = getRouteApi("/shell");

/**
 * The start page at /app/, inside the app shell: what happens in the
 * association, semester by semester, newest first, like the Werdegang of
 * a profile. Each semester has a card with its Chargen beside it, which
 * stays in view until the next semester's card pushes it up. Older
 * semesters load as the page scrolls on.
 */
export function HomeRoute(): ReactElement {
  const { user } = shell.useRouteContext();
  const messages = useMessages(appMessages).home;
  const timeline = useHomeTimeline();
  return (
    <TemplateFeed
      header={
        <OrgPageHeader
          title={messages.title(user.displayName)}
          description={messages.message}
          controls={<AtomFilterMenu {...timeline.filter} />}
        />
      }
      content={
        <OrgEndlessScroll
          sections={timeline.sections.map((section) => ({
            key: section.key,
            content: <Section section={section} hidden={timeline.hidden} />,
          }))}
          onReachEnd={timeline.onReachEnd}
          divided
        />
      }
    />
  );
}

function Section(props: {
  section: HomeSection;
  hidden: readonly Source[];
}): ReactElement {
  switch (props.section.kind) {
    case "semester":
      return (
        <OrgStickyAside
          content={<Timeline section={props.section} hidden={props.hidden} />}
          aside={<SemesterCard semester={props.section.semester} />}
        />
      );
    case "half-year":
      return <Timeline section={props.section} hidden={props.hidden} />;
  }
}

function Timeline(props: {
  section: HomeSection;
  hidden: readonly Source[];
}): ReactElement {
  const messages = useMessages(appMessages).home;
  const timeline = useSectionTimeline(props.section, props.hidden);
  return (
    <OrgLifeline
      title={messages.timeline}
      emptyText={messages.empty}
      entries={timeline.entries}
      now={timeline.now}
      appearance="plain"
    />
  );
}

function SemesterCard(props: { semester: SemesterPeriod }): ReactElement {
  const messages = useMessages(appMessages).home;
  const card = useSemesterCard(props.semester);
  return (
    <OrgDataSection
      title={card.title}
      rows={[]}
      links={[card.link]}
      content={
        <OrgPersonGrid
          label={messages.chargen}
          groups={[card.chargen]}
          emptyText={messages.noChargen}
          layout="list"
        />
      }
    />
  );
}
