import { getRouteApi, useNavigate, useParams } from "@tanstack/react-router";
import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../core/i18n/public-api/catalog";
import { DatePanel } from "../../features/chargieren/presentation/entry/date-panel";
import { NewDateEditor } from "../../features/chargieren/presentation/entry/new-date-editor";
import { EventPageScreen } from "../../features/events/presentation/entry/event-page-screen";
import { OccurrencesScreen } from "../../features/events/presentation/entry/occurrences-screen";
import { appMessages } from "./messages/app-messages";
import { ProblemPage } from "./problem-page";
import { chargierenDateHref, memberHrefFor } from "./navigation";
import { useChargierenDates } from "./use-chargieren-dates";
import { useHostMark } from "./use-host-mark";

const shell = getRouteApi("/shell");

/**
 * The Verbindung's events at /app/events, with the Chargiertermine for
 * those who see them. Who manages Chargiertermine enters a new one here
 * and then gets to its page.
 */
export function EventsRoute(): ReactElement {
  const { user, eventsFilter } = shell.useRouteContext();
  const messages = useMessages(appMessages).events;
  const navigate = useNavigate();
  const dates = useChargierenDates(
    user,
    eventsFilter,
    messages.newChargierenDate,
  );
  const openDatePage = (slug: string): void => {
    void navigate({ to: "/chargieren/$slug", params: { slug } });
  };
  const editor = (): ReactNode => {
    switch (dates.entry.kind) {
      case "closed":
        return null;
      case "open":
        return (
          <NewDateEditor
            timeZone={user.timeZone}
            day={dates.entry.day}
            onCreated={openDatePage}
            onClose={dates.onCloseEntry}
          />
        );
    }
  };
  return (
    <>
      <OccurrencesScreen
        onOpenEvent={(slug) => {
          void navigate({ to: "/events/$slug", params: { slug } });
        }}
        further={dates.further}
      />
      <DatePanel
        slug={dates.openSlug}
        dateHref={chargierenDateHref}
        useHostMark={useHostMark}
        memberHref={memberHrefFor(user)}
        onClose={dates.onClosePanel}
        onOpenPage={openDatePage}
      />
      {editor()}
    </>
  );
}

/**
 * The page of one event at /app/events/<slug>. A missing event and one
 * the user may not see show the same "Seite nicht gefunden" (ADR 039).
 */
export function EventRoute(): ReactElement {
  const { slug } = useParams({ from: "/shell/events/$slug" });
  const navigate = useNavigate();
  return (
    <EventPageScreen
      slug={slug}
      onBack={() => {
        void navigate({ to: "/events" });
      }}
      missing={
        <ProblemPage
          problem="not-found"
          onAction={() => {
            void navigate({ to: "/" });
          }}
        />
      }
    />
  );
}
