import { expect, fn, userEvent } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type CalendarFeedsState,
  CalendarFeedsView,
} from "./calendar-feeds-view";

const publicFeed = {
  url: "https://verbindung.example/feeds/events.ics",
  subscribeUrl: "webcal://verbindung.example/feeds/events.ics",
};

const shown: CalendarFeedsState = {
  feeds: {
    kind: "loaded",
    public: publicFeed,
    personal: {
      kind: "shown",
      link: {
        url: "https://verbindung.example/feeds/3q2-example-token.ics",
        subscribeUrl: "webcal://verbindung.example/feeds/3q2-example-token.ics",
      },
    },
  },
  isConfirmingRenewal: false,
  notice: "none",
  toast: { kind: "none" },
  busy: "enabled",
};

const meta = preview.meta({
  title: "Features/Events/CalendarFeeds",
  component: CalendarFeedsView,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: shown,
    onCopy: fn(),
    onRenew: fn(),
    onRenewConfirm: fn(),
    onRenewCancel: fn(),
  },
});

export const Shown = meta.story({
  play: async ({ args, canvas }) => {
    const [copy] = canvas.getAllByRole("button", { name: "Link kopieren" });
    await userEvent.click(copy);
    await expect(args.onCopy).toHaveBeenCalledWith(
      "https://verbindung.example/feeds/3q2-example-token.ics",
    );
    const [open] = canvas.getAllByRole("link", {
      name: "In Kalender-App öffnen",
    });
    await expect(open).toHaveAttribute(
      "href",
      "webcal://verbindung.example/feeds/3q2-example-token.ics",
    );
  },
});

export const Hidden = meta.story({
  args: {
    state: {
      ...shown,
      feeds: {
        kind: "loaded",
        public: publicFeed,
        personal: { kind: "hidden", since: "2026-12-20T18:30:00Z" },
      },
      toast: { kind: "shown", key: 1, change: "copied" },
    },
  },
  play: async ({ args, canvas }) => {
    const [renew] = canvas.getAllByRole("button", { name: "Link erneuern" });
    await userEvent.click(renew);
    await expect(args.onRenew).toHaveBeenCalledTimes(1);
  },
});

export const ConfirmRenewal = meta.story({
  args: { state: { ...shown, isConfirmingRenewal: true } },
});

export const RenewalFailed = meta.story({
  args: { state: { ...shown, notice: "failed" } },
});

export const Loading = meta.story({
  args: { state: { ...shown, feeds: { kind: "loading" } } },
});

export const Failed = meta.story({
  args: { state: { ...shown, feeds: { kind: "failed" } } },
});
