import {
  createContext,
  type ReactElement,
  type ReactNode,
  useContext,
} from "react";
import { dayIn } from "../internal/today";

/**
 * What reading a search query needs to know about the instance: its time
 * zone, an IANA name such as Europe/Berlin, and today's date in that zone
 * as YYYY-MM-DD. Relative date words such as "gestern" and plain dates in
 * a query are days in this zone (ADR 042).
 */
export type SearchQuerySettings = {
  readonly timeZone: string;
  readonly today: string;
};

const TimeZoneContext = createContext<string | null>(null);

/**
 * Provides the instance's time zone to the search queries below it. The
 * app sets it from the session (v1/access.session.get).
 */
export function SearchQueryProvider(props: {
  timeZone: string;
  children: ReactNode;
}): ReactElement {
  return (
    <TimeZoneContext value={props.timeZone}>{props.children}</TimeZoneContext>
  );
}

/**
 * The time zone of the nearest SearchQueryProvider and today's date in
 * it, computed on every render so it changes at midnight. Throws outside
 * a provider: a query read in the browser's time zone would silently find
 * other days.
 */
export function useSearchQuery(): SearchQuerySettings {
  const timeZone = useContext(TimeZoneContext);
  if (timeZone === null) {
    throw new Error("SearchQueryProvider is missing above this screen.");
  }
  return { timeZone, today: dayIn(timeZone, new Date()) };
}
