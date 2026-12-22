import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { EventsFacade } from "../../domain/public-api/events-facade";
import type {
  CalendarFeedsState,
  FeedLink,
} from "../views/calendar-feeds-view";
import { feedsQuery } from "./event-queries";

/**
 * The state and actions of the calendar subscription: the feeds, copying
 * their address, and renewing the personal one.
 */
export function useCalendarFeedsViewModel(facade: EventsFacade) {
  const queryClient = useQueryClient();
  const [isConfirmingRenewal, setConfirmingRenewal] = useState(false);
  const [toast, setToast] = useState<CalendarFeedsState["toast"]>({
    kind: "none",
  });
  const feeds = useQuery(feedsQuery(facade));
  const show = (change: "copied" | "renewed"): void =>
    setToast((last) => ({
      kind: "shown",
      key: last.kind === "shown" ? last.key + 1 : 1,
      change,
    }));
  const renewal = useMutation({
    mutationFn: () => facade.renewFeed(),
    onSuccess: (links) => {
      queryClient.setQueryData(feedsQuery(facade).queryKey, links);
      setConfirmingRenewal(false);
      show("renewed");
    },
  });
  const state: CalendarFeedsState = {
    feeds: feeds.isPending
      ? { kind: "loading" }
      : feeds.isError
        ? { kind: "failed" }
        : {
            kind: "loaded",
            personal: link(feeds.data.personalFeedUrl),
          },
    isConfirmingRenewal,
    notice: renewal.isError ? "failed" : "none",
    toast,
    busy: renewal.isPending ? "pending" : "enabled",
  };
  return {
    state,
    onCopy: (url: string) => {
      void navigator.clipboard.writeText(url).then(() => show("copied"));
    },
    onRenew: () => setConfirmingRenewal(true),
    onRenewConfirm: () => renewal.mutate(),
    onRenewCancel: () => setConfirmingRenewal(false),
  };
}

/** Calendar apps subscribe to webcal:// and fetch it over HTTPS. */
function link(url: string): FeedLink {
  return { url, subscribeUrl: url.replace(/^https?:/, "webcal:") };
}
