import { MolNotice } from "../../design-system/molecules/notice/mol-notice.tsx";
import { OrgAgenda } from "../../design-system/organisms/agenda/org-agenda.tsx";
import { OrgCoverGrid } from "../../design-system/organisms/cover-grid/org-cover-grid.tsx";
import { OrgFilterMenu } from "../../design-system/organisms/filter-menu/org-filter-menu.tsx";
import { OrgRecordPanel } from "../../design-system/organisms/record-panel/org-record-panel.tsx";
import {
  OrgSectionGrid,
  type SectionGridCard,
} from "../../design-system/organisms/section-grid/org-section-grid.tsx";
import { OrgTaskList } from "../../design-system/organisms/task-list/org-task-list.tsx";
import { TemplateFeed } from "../../design-system/templates/feed/template-feed.tsx";
import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../core/i18n/public-api/catalog";
import { appMessages } from "./messages/app-messages";
import {
  BIRTHDAY_FILTERS,
  CARD_ENTRIES,
  type OverviewCard,
  type OverviewPanel,
  type PanelCard,
  type OverviewUser,
  useHomeOverview,
} from "./use-home-overview";

type Messages = ReturnType<typeof useHomeMessages>;

/**
 * The overview of the start page: a greeting with the current semester,
 * then cards of the next events, what is left to do, the coming
 * birthdays, the semester jubilees, and the newest photos.
 * controls, such as the switch of the views, stand in the header.
 */
export function HomeOverview(props: {
  user: OverviewUser;
  controls: ReactNode;
}): ReactElement {
  const messages = useHomeMessages();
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
            cards={overview.cards.map((card) => cardOf(card, messages))}
          />
          <Panel panel={overview.panel} messages={messages} />
          {overview.uploadPanel}
        </>
      }
    />
  );
}

function useHomeMessages() {
  return useMessages(appMessages).home;
}

function Panel(props: {
  panel: OverviewPanel;
  messages: Messages;
}): ReactElement | null {
  const { panel, messages } = props;
  switch (panel.kind) {
    case "closed":
      return null;
    case "open":
      return (
        <OrgRecordPanel
          isOpen={true}
          title={titleOf(panel.card, messages)}
          recordKey={panel.card.kind}
          closeLabel={messages.close}
          onClose={panel.onClose}
        >
          <Entries card={panel.card} messages={messages} />
        </OrgRecordPanel>
      );
  }
}

function cardOf(card: OverviewCard, messages: Messages): SectionGridCard {
  const title = titleOf(card, messages);
  const frame = { id: card.id, title, showAll: card.showAll };
  switch (card.kind) {
    case "events":
      return {
        ...frame,
        content: (
          <OrgAgenda
            label={title}
            entries={card.entries.slice(0, CARD_ENTRIES)}
            emptyText={messages.noEvents}
            appearance="plain"
          />
        ),
      };
    case "photos":
      return {
        ...frame,
        content: (
          <OrgCoverGrid
            label={title}
            groups={[{ id: card.id, cards: [card.album] }]}
          />
        ),
      };
    case "birthdays":
      return {
        ...frame,
        controls: <BirthdayFilter card={card} messages={messages} />,
        content: (
          <Entries card={card} messages={messages} limit={CARD_ENTRIES} />
        ),
      };
    case "tasks":
    case "jubilees":
      return {
        ...frame,
        content: (
          <Entries card={card} messages={messages} limit={CARD_ENTRIES} />
        ),
      };
  }
}

function titleOf(card: OverviewCard, messages: Messages): string {
  switch (card.kind) {
    case "events":
      return messages.nextEvents;
    case "tasks":
      return messages.tasks;
    case "birthdays":
      return messages.birthdays;
    case "jubilees":
      return messages.jubilees;
    case "photos":
      return messages.newPhotos;
  }
}

/** The entries of a card, the first limit of them, or all in its panel. */
function Entries(props: {
  card: PanelCard;
  messages: Messages;
  limit?: number;
}): ReactElement {
  const { card, messages } = props;
  const title = titleOf(card, messages);
  switch (card.kind) {
    case "tasks":
      return (
        <>
          {card.notices.map((notice) => (
            <MolNotice key={notice} tone="danger" text={notice} />
          ))}
          <OrgTaskList label={title} items={card.items.slice(0, props.limit)} />
        </>
      );
    case "birthdays":
      return (
        <OrgAgenda
          label={title}
          entries={card.entries.slice(0, props.limit)}
          emptyText={messages.noBirthdays}
          appearance="plain"
        />
      );
    case "jubilees":
      return (
        <OrgAgenda
          label={title}
          entries={card.entries.slice(0, props.limit)}
          emptyText={messages.noJubilees}
          appearance="plain"
        />
      );
  }
}

function BirthdayFilter(props: {
  card: Extract<OverviewCard, { kind: "birthdays" }>;
  messages: Messages;
}): ReactElement {
  const { card, messages } = props;
  return (
    <OrgFilterMenu
      label={messages.filter}
      selectAll={messages.selectAll}
      only={messages.onlyFilter}
      sections={[
        {
          kind: "single",
          id: card.id,
          title: messages.birthdayFilter,
          selectedId: card.filter,
          defaultId: BIRTHDAY_FILTERS.milestones,
          options: [
            {
              id: BIRTHDAY_FILTERS.milestones,
              label: messages.milestones,
              onSelect: () => card.onFilterChange("milestones"),
            },
            {
              id: BIRTHDAY_FILTERS.all,
              label: messages.allBirthdays,
              onSelect: () => card.onFilterChange("all"),
            },
          ],
        },
      ]}
      reset={{
        label: messages.reset,
        onReset: () => card.onFilterChange("milestones"),
      }}
    />
  );
}
