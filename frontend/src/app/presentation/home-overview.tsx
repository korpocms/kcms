import { AtomToggleGroup } from "../../design-system/atoms/toggle-group/atom-toggle-group.tsx";
import { MolNotice } from "../../design-system/molecules/notice/mol-notice.tsx";
import { OrgAgenda } from "../../design-system/organisms/agenda/org-agenda.tsx";
import { OrgCoverGrid } from "../../design-system/organisms/cover-grid/org-cover-grid.tsx";
import { OrgDataSection } from "../../design-system/organisms/data-section/org-data-section.tsx";
import { OrgSectionGrid } from "../../design-system/organisms/section-grid/org-section-grid.tsx";
import { OrgTaskList } from "../../design-system/organisms/task-list/org-task-list.tsx";
import { TemplateFeed } from "../../design-system/templates/feed/template-feed.tsx";
import { useNavigate } from "@tanstack/react-router";
import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../core/i18n/public-api/catalog";
import { appMessages } from "./messages/app-messages";
import {
  BIRTHDAY_FILTERS,
  type OverviewCard,
  type OverviewUser,
  useHomeOverview,
} from "./use-home-overview";

/**
 * The overview of the start page: a greeting with the current semester,
 * then cards of the next events, what is left to do, the coming
 * birthdays, and the newest photos. controls, such as the switch of the
 * views, stand in the header.
 */
export function HomeOverview(props: {
  user: OverviewUser;
  controls: ReactNode;
}): ReactElement {
  const overview = useHomeOverview(props.user);
  return (
    <TemplateFeed
      header={{
        title: overview.greeting,
        description: overview.semesterName,
        controls: props.controls,
      }}
      content={
        <>
          <OrgSectionGrid
            sections={overview.cards.map((card) => ({
              id: card.id,
              content: <Card card={card} />,
            }))}
          />
          {overview.uploadPanel}
        </>
      }
    />
  );
}

function Card(props: { card: OverviewCard }): ReactElement {
  const messages = useMessages(appMessages).home;
  const navigate = useNavigate();
  const card = props.card;
  switch (card.kind) {
    case "events":
      return (
        <OrgDataSection
          title={messages.nextEvents}
          rows={[]}
          action={{
            label: messages.allEvents,
            onPress: () => void navigate({ to: "/events" }),
          }}
          content={
            <OrgAgenda
              label={messages.nextEvents}
              entries={card.entries}
              emptyText={messages.noEvents}
              appearance="plain"
            />
          }
        />
      );
    case "tasks":
      return (
        <OrgDataSection
          title={messages.tasks}
          rows={[]}
          content={
            <>
              {card.notices.map((notice) => (
                <MolNotice key={notice} tone="danger" text={notice} />
              ))}
              <OrgTaskList label={messages.tasks} items={card.items} />
            </>
          }
        />
      );
    case "birthdays":
      return (
        <OrgDataSection
          title={messages.birthdays}
          rows={[]}
          content={
            <>
              <AtomToggleGroup
                label={messages.birthdayFilter}
                options={[
                  {
                    id: BIRTHDAY_FILTERS.milestones,
                    label: messages.milestones,
                  },
                  { id: BIRTHDAY_FILTERS.all, label: messages.allBirthdays },
                ]}
                selectedId={card.filter}
                onChange={card.onFilterChange}
              />
              <OrgAgenda
                label={messages.birthdays}
                entries={card.entries}
                emptyText={messages.noBirthdays}
                appearance="plain"
              />
            </>
          }
        />
      );
    case "photos":
      return (
        <OrgDataSection
          title={messages.newPhotos}
          rows={[]}
          action={{
            label: messages.allPhotos,
            onPress: () => void navigate({ to: "/fotos" }),
          }}
          content={
            <OrgCoverGrid
              label={messages.newPhotos}
              groups={[{ id: card.id, cards: [card.album] }]}
            />
          }
        />
      );
  }
}
