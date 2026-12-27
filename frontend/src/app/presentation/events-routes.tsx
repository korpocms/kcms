import { useNavigate, useParams } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { EventPageScreen } from "../../features/events/presentation/entry/event-page-screen";
import { OccurrencesScreen } from "../../features/events/presentation/entry/occurrences-screen";
import { ProblemPage } from "./problem-page";

/** The Verbindung's events at /app/events. */
export function EventsRoute(): ReactElement {
  const navigate = useNavigate();
  return (
    <OccurrencesScreen
      onOpenEvent={(slug) => {
        void navigate({ to: "/events/$slug", params: { slug } });
      }}
    />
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
