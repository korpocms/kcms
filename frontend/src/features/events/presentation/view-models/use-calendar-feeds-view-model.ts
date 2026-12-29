import { useState } from "react";
import type { ReadState } from "../../../../core/query/public-api/read";
import { useReadCache } from "../../../../core/query/public-api/read-cache";
import {
  type ReportedOutcome,
  useChange,
} from "../../../../core/query/public-api/use-change";
import { useRead } from "../../../../core/query/public-api/use-read";
import type { RequestResult } from "../../../../core/result/public-api/request-result";
import type {
  EventsFacade,
  FeedLinksEntry,
} from "../../domain/public-api/events-facade";
import type {
  CalendarFeedsState,
  FeedLink,
} from "../views/calendar-feeds-view";
import { feedsRead } from "./event-queries";

/**
 * The state and actions of the calendar subscription: the feeds, copying
 * their address, and renewing the personal one.
 */
export function useCalendarFeedsViewModel(facade: EventsFacade) {
  const cache = useReadCache();
  const [isConfirmingRenewal, setConfirmingRenewal] = useState(false);
  const [toast, setToast] = useState<CalendarFeedsState["toast"]>({
    kind: "none",
  });
  const [notice, setNotice] = useState<CalendarFeedsState["notice"]>("none");
  const feeds = useRead(feedsRead(facade));
  const show = (change: "copied" | "renewed"): void =>
    setToast((last) => ({
      kind: "shown",
      key: last.kind === "shown" ? last.key + 1 : 1,
      change,
    }));
  const renewal = useChange({
    run: () => facade.renewFeed(),
    onOutcome: (outcome) => {
      setNotice(noticeOf(outcome));
      if (outcome.kind === "success") {
        cache.set(feedsRead(facade), outcome.data);
        setConfirmingRenewal(false);
        show("renewed");
      }
    },
  });
  const state: CalendarFeedsState = {
    feeds: feedsState(feeds),
    isConfirmingRenewal,
    notice,
    toast,
    busy: renewal.isRunning ? "pending" : "enabled",
  };
  return {
    state,
    onCopy: (url: string) => {
      void navigator.clipboard.writeText(url).then(() => show("copied"));
    },
    onRenew: () => setConfirmingRenewal(true),
    onRenewConfirm: () => {
      if (!renewal.isRunning) {
        setNotice("none");
        renewal.start();
      }
    },
    onRenewCancel: () => setConfirmingRenewal(false),
  };
}

function noticeOf(
  outcome: ReportedOutcome<RequestResult<FeedLinksEntry>>,
): CalendarFeedsState["notice"] {
  switch (outcome.kind) {
    case "success":
      return "none";
    case "serverError":
    case "timeout":
    case "unreachable":
    case "invalidResponse":
      return "failed";
  }
}

function feedsState(
  feeds: ReadState<FeedLinksEntry>,
): CalendarFeedsState["feeds"] {
  switch (feeds.kind) {
    case "idle":
    case "loading":
      return { kind: "loading" };
    case "failed":
      return { kind: "failed" };
    case "loaded":
      return { kind: "loaded", personal: link(feeds.data.personalFeedUrl) };
  }
}

/** Calendar apps subscribe to webcal:// and fetch it over HTTPS. */
function link(url: string): FeedLink {
  return { url, subscribeUrl: url.replace(/^https?:/, "webcal:") };
}
