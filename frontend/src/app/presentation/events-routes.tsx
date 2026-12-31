import { getRouteApi, useNavigate, useParams } from "@tanstack/react-router";
import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../core/i18n/public-api/catalog";
import { NewDateEditor } from "../../features/chargieren/presentation/entry/new-date-editor";
import { EventPageScreen } from "../../features/events/presentation/entry/event-page-screen";
import { OccurrencesScreen } from "../../features/events/presentation/entry/occurrences-screen";
import { appMessages } from "./messages/app-messages";
import { ProblemPage } from "./problem-page";
import { useNewChargierenDate } from "./use-new-chargieren-date";

const shell = getRouteApi("/shell");

/**
 * The Verbindung's events at /app/events. Who manages Chargiertermine
 * enters a new one here and then gets to its page.
 */
export function EventsRoute(): ReactElement {
  const { user } = shell.useRouteContext();
  const messages = useMessages(appMessages).events;
  const navigate = useNavigate();
  const newDate = useNewChargierenDate(
    messages.newChargierenDate,
    user.managesChargieren,
  );
  const editor = (): ReactNode => {
    switch (newDate.entry) {
      case "closed":
        return null;
      case "open":
        return (
          <NewDateEditor
            timeZone={user.timeZone}
            onCreated={(slug) => {
              void navigate({ to: "/chargieren/$slug", params: { slug } });
            }}
            onClose={newDate.close}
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
        further={newDate.further}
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
