import { expect, fn, userEvent } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type DirectoryOrganization,
  type DirectoryState,
  DirectoryView,
} from "./directory-view";

/** Three stripes of 9 units each, from top to bottom. */
function band(
  colours: readonly string[],
  text: string,
): DirectoryOrganization["colours"] {
  return {
    kind: "band",
    parts: colours.map((colour) => ({ units: 27 / colours.length, colour })),
    text,
  };
}

const ZOLLERN: DirectoryOrganization = {
  id: "o-1",
  href: "#zollern",
  name: "Zollern",
  type: { kind: "text", text: "KStV" },
  abbreviation: { kind: "text", text: "Zo" },
  umbrella: { kind: "numbered", umbrella: "KV", number: "42" },
  status: "active",
  colours: band(["#1C1B1F", "#FFFFFF", "#D4A72C"], "Schwarz, Weiß, Gold"),
};

const loaded: DirectoryState = {
  query: "",
  list: {
    kind: "loaded",
    count: 5,
    towns: [
      {
        city: "Bonn",
        organizations: [
          {
            id: "o-2",
            href: "#askania",
            name: "Askania-Burgundia",
            type: { kind: "text", text: "KStV" },
            abbreviation: { kind: "text", text: "Ask-Bg" },
            umbrella: { kind: "numbered", umbrella: "KV", number: "7" },
            status: "active",
            colours: {
              kind: "band",
              parts: [
                { units: 1, colour: "#C0C4CA" },
                { units: 4, colour: "#1E7B34" },
                { units: 9.5, colour: "#FFFFFF" },
                { units: 9.5, colour: "#1C1B1F" },
                { units: 4, colour: "#1E7B34" },
                { units: 1, colour: "#C0C4CA" },
              ],
              text: "Weiß-Schwarz auf grünem Grund mit silberner Perkussion",
            },
          },
          {
            id: "o-3",
            href: "#ortszirkel-bonn",
            name: "Ortszirkel Bonn",
            type: { kind: "empty" },
            abbreviation: { kind: "empty" },
            umbrella: { kind: "named", umbrella: "KV" },
            status: "active",
            colours: { kind: "none" },
          },
        ],
      },
      {
        city: "Münster",
        organizations: [
          {
            id: "o-4",
            href: "#saxonia",
            name: "Saxonia",
            type: { kind: "text", text: "AV" },
            abbreviation: { kind: "text", text: "Sx" },
            umbrella: { kind: "none" },
            status: "suspended",
            colours: band(["#1F4E9C", "#FFFFFF", "#C8102E"], "Blau, Weiß, Rot"),
          },
          {
            id: "o-5",
            href: "#unitas",
            name: "Unitas",
            type: { kind: "text", text: "KStV" },
            abbreviation: { kind: "empty" },
            umbrella: { kind: "numbered", umbrella: "KV", number: "12" },
            status: "active",
            colours: {
              kind: "band",
              parts: [
                { units: 13.5, colour: "#7B1E2B" },
                { units: 13.5, colour: null },
              ],
              text: "Weinrot-Lachsrot",
            },
          },
        ],
      },
      { city: "Tübingen", organizations: [ZOLLERN] },
    ],
  },
};

const meta = preview.meta({
  title: "Features/Organizations/Directory",
  component: DirectoryView,
  parameters: {
    layout: "padded",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: loaded,
    onQueryChange: fn(),
  },
});

/**
 * Grouped by city: each card names type and name, Kürzel and Dachverband
 * with its number, and draws the colours as a band; one without colours
 * has an empty cover, and a suspended one says "vertagt".
 */
export const Loaded = meta.story({
  play: async ({ args, canvas }) => {
    await expect(
      canvas.getAllByRole("heading", { name: "Bonn (2)" }),
    ).toHaveLength(2);
    for (const link of canvas.getAllByRole("link", {
      name: "KStV Zollern",
    })) {
      await expect(link).toHaveAttribute("href", "#zollern");
    }
    await expect(canvas.getAllByText("KV · Nr. 42")).toHaveLength(2);
    await expect(canvas.getAllByText("vertagt")).toHaveLength(2);
    await expect(
      canvas.getAllByRole("img", { name: "Schwarz, Weiß, Gold" }),
    ).toHaveLength(2);
    await expect(
      canvas.getAllByRole("img", { name: "Keine Farben" }),
    ).toHaveLength(2);
    await expect(canvas.getAllByText("5 Korporationen")).toHaveLength(2);
    const [search] = canvas.getAllByRole("searchbox", {
      name: "Korporationen durchsuchen",
    });
    await userEvent.type(search as HTMLElement, "B");
    await expect(args.onQueryChange).toHaveBeenCalledWith("B");
  },
});

export const Loading = meta.story({
  args: { state: { query: "", list: { kind: "loading" } } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Korporationen werden geladen …"),
    ).toHaveLength(2);
  },
});

export const Failed = meta.story({
  args: { state: { query: "", list: { kind: "failed" } } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Die Korporationen konnten nicht geladen werden."),
    ).toHaveLength(2);
  },
});

/** The register holds no active or suspended organization. */
export const Empty = meta.story({
  args: { state: { query: "", list: { kind: "empty" } } },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Noch keine Korporationen")).toHaveLength(
      2,
    );
  },
});

/** The search finds no organization. */
export const NoMatch = meta.story({
  args: { state: { query: "Hamburg", list: { kind: "noMatch" } } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Keine Korporation passt zur Suche."),
    ).not.toHaveLength(0);
  },
});
