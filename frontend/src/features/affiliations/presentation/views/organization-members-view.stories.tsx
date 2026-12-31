import { expect } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { OrganizationMembersView } from "./organization-members-view";

const meta = preview.meta({
  title: "Features/Affiliations/OrganizationMembers",
  component: OrganizationMembersView,
  parameters: { layout: "padded", screenshot: { widths: [390, 1280] } },
  args: {
    state: {
      kind: "loaded",
      members: [
        {
          memberId: "m-1",
          name: "Jonas Klein",
          href: "#jonas",
          standing: {
            kind: "current",
            step: "Philistrierung",
            period: { kind: "since", semester: "WS 2014/15" },
          },
        },
        {
          memberId: "m-2",
          name: "Maximilian-Alexander Freiherr von Hohenstein-Lichtenfels",
          href: "#maximilian",
          standing: {
            kind: "current",
            step: "Ehrenmitglied wegen der Verdienste um das gemeinsame Haus",
            period: { kind: "since", semester: "SoSe 2019" },
          },
        },
        {
          memberId: "m-3",
          name: "Paul Zander",
          href: "#paul",
          standing: { kind: "unknown" },
        },
        {
          memberId: "m-4",
          name: "Simon Weber",
          href: "#simon",
          standing: {
            kind: "former",
            period: { kind: "range", from: "WS 1998/99", to: "SoSe 2004" },
          },
        },
        {
          memberId: "m-5",
          name: "Emil Winter",
          href: "#emil",
          standing: {
            kind: "former",
            period: { kind: "until", semester: "SoSe 2004" },
          },
        },
      ],
    },
  },
});

/** Lasting memberships, one without a Station, and two that ended. */
export const Default = meta.story({
  play: async ({ canvas }) => {
    const [list] = canvas.getAllByRole("list", { name: "Unsere Mitglieder" });
    await expect(list?.children).toHaveLength(5);
    for (const text of [
      "Philistrierung · seit WS 2014/15",
      "ehemalig · WS 1998/99 – SoSe 2004",
      "ehemalig · bis SoSe 2004",
    ]) {
      await expect(canvas.getAllByText(text)[0]).toBeVisible();
    }
    await expect(
      canvas.getAllByRole("link", { name: "Jonas Klein" })[0],
    ).toHaveAttribute("href", "#jonas");
  },
});

export const Empty = meta.story({
  args: { state: { kind: "loaded", members: [] } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText(
        "Bisher gehört niemand von uns zu dieser Korporation.",
      )[0],
    ).toBeVisible();
  },
});

export const Loading = meta.story({
  args: { state: { kind: "loading" } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("heading", { name: "Unsere Mitglieder" })[0],
    ).toBeVisible();
    await expect(canvas.getAllByText("Wird geladen …")[0]).toBeInTheDocument();
  },
});

export const Failed = meta.story({
  args: { state: { kind: "failed" } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("heading", { name: "Unsere Mitglieder" })[0],
    ).toBeVisible();
    await expect(canvas.getAllByRole("alert")[0]).toHaveTextContent(
      "Die Daten konnten nicht geladen werden.",
    );
  },
});
