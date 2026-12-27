import { MolTitleMessage } from "../../design-system/molecules/title-message/mol-title-message.tsx";
import { OrgDataSection } from "../../design-system/organisms/data-section/org-data-section.tsx";
import { OrgEndlessScroll } from "../../design-system/organisms/endless-scroll/org-endless-scroll.tsx";
import { OrgLifeline } from "../../design-system/organisms/lifeline/org-lifeline.tsx";
import { OrgPersonGrid } from "../../design-system/organisms/person-grid/org-person-grid.tsx";
import { OrgStickyAside } from "../../design-system/organisms/sticky-aside/org-sticky-aside.tsx";
import { TemplateFeed } from "../../design-system/templates/feed/template-feed.tsx";
import { AtomToggleGroup } from "../../design-system/atoms/toggle-group/atom-toggle-group.tsx";
import { glyphs } from "../../design-system/icons/glyphs.ts";
import { getRouteApi, useNavigate } from "@tanstack/react-router";
import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../core/i18n/public-api/catalog";
import { HomeOverview } from "./home-overview";
import { SEMESTER_ORIGINS } from "./semester-origin";
import { appMessages } from "./messages/app-messages";
import { HOME_VIEWS, type HomeView, useHomeView } from "./use-home-overview";
import {
  type HomeSection,
  useHomeTimeline,
  useSectionTimeline,
  useSemesterSection,
} from "./use-home-timeline";

const NOTHING_HIDDEN = [] as const;
const shell = getRouteApi("/shell");

/**
 * The start page at /app/, inside the app shell, in the view the address
 * names: the overview of what is next, the default, or the timeline. The
 * switch of the views stands in the header of both.
 */
export function HomeRoute(): ReactElement {
  const { user } = shell.useRouteContext();
  const home = useHomeView();
  const controls = <ViewSwitch view={home.view} onChange={home.onViewChange} />;
  switch (home.view) {
    case "timeline":
      return <HomeTimeline controls={controls} />;
    case "overview":
      return <HomeOverview user={user} controls={controls} />;
  }
}

function ViewSwitch(props: {
  view: HomeView;
  onChange: (view: string) => void;
}): ReactElement {
  const messages = useMessages(appMessages).home;
  return (
    <AtomToggleGroup
      label={messages.view}
      options={[
        {
          id: HOME_VIEWS.overview,
          label: messages.viewOverview,
          glyph: glyphs.home,
          showLabel: true,
        },
        {
          id: HOME_VIEWS.timeline,
          label: messages.viewTimeline,
          glyph: glyphs.clock,
          showLabel: true,
        },
      ]}
      selectedId={props.view}
      onChange={props.onChange}
    />
  );
}

/**
 * The timeline of the start page: what happens in the
 * association, semester by semester, newest first, like the Werdegang of
 * a profile. The header stays in view and names the semester in view.
 * Each semester starts with its name and days, and has its details beside
 * it, which stay in view until the next semester's push them up. Older
 * semesters load as the page scrolls on.
 */
function HomeTimeline(props: { controls: ReactNode }): ReactElement {
  const messages = useMessages(appMessages).home;
  const timeline = useHomeTimeline();
  return (
    <TemplateFeed
      isHeaderSticky={true}
      header={{
        title: messages.title,
        description: timeline.description,
        controls: props.controls,
      }}
      content={
        <OrgEndlessScroll
          sections={timeline.sections.map((section) => ({
            key: section.key,
            content: <Section section={section} />,
          }))}
          onReachEnd={timeline.onReachEnd}
          onSectionInView={timeline.onSectionInView}
          divided
        />
      }
    />
  );
}

function Section(props: { section: HomeSection }): ReactElement {
  switch (props.section.kind) {
    case "semester":
      return <SemesterSection section={props.section} />;
    case "half-year":
      return <Timeline section={props.section} />;
  }
}

function SemesterSection(props: {
  section: Extract<HomeSection, { kind: "semester" }>;
}): ReactElement {
  const messages = useMessages(appMessages).home;
  const navigate = useNavigate();
  const semester = useSemesterSection(props.section);
  return (
    <OrgStickyAside
      heading={
        <MolTitleMessage title={semester.title} message={semester.period} />
      }
      content={<Timeline section={props.section} />}
      aside={
        <OrgDataSection
          title={messages.details}
          rows={[]}
          action={{
            label: messages.seeAll,
            onPress: () =>
              void navigate({
                to: "/semesters/$semesterId",
                params: { semesterId: props.section.semester.id },
                search: { von: SEMESTER_ORIGINS.home },
              }),
          }}
          content={
            <OrgPersonGrid
              label={messages.chargen}
              groups={[semester.chargen]}
              emptyText={messages.noChargen}
              layout="list"
            />
          }
        />
      }
    />
  );
}

function Timeline(props: { section: HomeSection }): ReactElement {
  const messages = useMessages(appMessages).home;
  const timeline = useSectionTimeline(props.section, NOTHING_HIDDEN);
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
