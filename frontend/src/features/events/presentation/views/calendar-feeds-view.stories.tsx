import { expect, fn, userEvent } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type CalendarFeedsState,
  CalendarFeedsView,
} from "./calendar-feeds-view";

const shown: CalendarFeedsState = {
  feeds: {
    kind: "loaded",
    personal: {
      url: "https://verbindung.example/feeds/3q2-example-token.ics",
      subscribeUrl: "webcal://verbindung.example/feeds/3q2-example-token.ics",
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
    await expect(canvas.getAllByText(/jeden Termin doppelt/)).toHaveLength(2);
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
