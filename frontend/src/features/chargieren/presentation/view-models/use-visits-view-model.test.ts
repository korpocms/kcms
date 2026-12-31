import { describe, expect, it } from "vitest";
import { visitItem } from "./use-visits-view-model";

const visit = {
  id: "d-1",
  slug: "2027-05-15-125-stiftungsfest",
  date: "2027-05-15",
  name: "125. Stiftungsfest",
  isCancelled: false,
  participantCount: 2,
};

const href = (slug: string) => `/app/chargieren/${slug}`;

describe("visitItem", () => {
  it("splits the day and links to the page", () => {
    expect(visitItem(visit, "2027-01-01", href)).toEqual({
      id: "d-1",
      href: "/app/chargieren/2027-05-15-125-stiftungsfest",
      day: { year: 2027, month: 5, day: 15 },
      name: "125. Stiftungsfest",
      participantCount: 2,
      isCancelled: false,
      isPast: false,
    });
  });

  it("is past only once its day is over", () => {
    expect(visitItem(visit, "2027-05-15", href).isPast).toBe(false);
    expect(visitItem(visit, "2027-05-16", href).isPast).toBe(true);
  });
});
