import { describe, expect, it } from "vitest";
import type { ChargierenDateEntry } from "../../domain/public-api/chargieren-facade";
import { checkedForm, EMPTY_FORM, formOf, typed } from "./date-form";

const BERLIN = "Europe/Berlin";

const date: ChargierenDateEntry = {
  id: "d-1",
  slug: "2027-05-15-125-stiftungsfest",
  date: "2027-05-15",
  name: "125. Stiftungsfest",
  startsAt: "2027-05-15T17:00:00Z",
  endsAt: "2027-05-15T21:59:59Z",
  timeZone: BERLIN,
  isAllDay: false,
  location: "Festsaal",
  dressCode: "Vollwichs",
  host: { id: "o-1", name: "KStV Askania-Burgundia Bonn" },
  isCancelled: true,
  participants: [],
  ownMemberId: null,
  canManage: true,
};

const filled = { ...EMPTY_FORM, name: "Kommers", date: "2027-05-15" };

const startsAt = (time: string) =>
  checkedForm({ ...filled, time }, BERLIN).input?.startsAt;

describe("formOf", () => {
  it("shows day and time in the zone of the installation", () => {
    expect(formOf(date)).toEqual({
      ...EMPTY_FORM,
      name: "125. Stiftungsfest",
      hostId: "o-1",
      date: "2027-05-15",
      time: "19:00",
      location: "Festsaal",
      dressCode: "Vollwichs",
      isCancelled: true,
    });
  });

  it("leaves the time of an all-day date and a missing host empty", () => {
    const form = formOf({
      ...date,
      startsAt: "2027-05-14T22:00:00Z",
      isAllDay: true,
      host: null,
    });
    expect([form.date, form.time, form.hostId]).toEqual(["2027-05-15", "", ""]);
  });

  it("saves what it read", () => {
    expect(checkedForm(formOf(date), BERLIN).input).toEqual({
      name: "125. Stiftungsfest",
      startsAt: "2027-05-15T17:00:00.000Z",
      isAllDay: false,
      location: "Festsaal",
      dressCode: "Vollwichs",
      hostId: "o-1",
      isCancelled: true,
    });
  });
});

describe("checkedForm", () => {
  it("makes a date without a time all-day", () => {
    expect(checkedForm(filled, BERLIN).input).toEqual({
      name: "Kommers",
      startsAt: "2027-05-14T22:00:00.000Z",
      isAllDay: true,
      location: "",
      dressCode: "",
      hostId: null,
      isCancelled: false,
    });
  });

  it.each(["19", "19:00", "19.00", "1900", " 19 Uhr "])(
    "reads the time %s",
    (time) => {
      expect(startsAt(time)).toBe("2027-05-15T17:00:00.000Z");
    },
  );

  it("reads a time with one digit for the hour", () => {
    expect(startsAt("9:30")).toBe("2027-05-15T07:30:00.000Z");
    expect(startsAt("930")).toBe("2027-05-15T07:30:00.000Z");
  });

  it.each(["24", "19:60", "19:3", "abends", "-1"])(
    "refuses the time %s instead of making the date all-day",
    (time) => {
      const checked = checkedForm({ ...filled, time }, BERLIN);
      expect(checked.input).toBeNull();
      expect(checked.form.timeProblem).toBe("invalid");
    },
  );

  it("names every missing field at once", () => {
    const checked = checkedForm({ ...EMPTY_FORM, name: "  " }, BERLIN);
    expect(checked.input).toBeNull();
    expect(checked.form).toMatchObject({
      nameProblem: "invalid",
      dateProblem: "invalid",
      timeProblem: "none",
      hostProblem: "none",
    });
  });
});

describe("typed", () => {
  it("clears the problem of the changed field only", () => {
    const { form } = checkedForm(EMPTY_FORM, BERLIN);
    expect(typed(form, { ...form, name: "K" })).toMatchObject({
      nameProblem: "none",
      dateProblem: "invalid",
    });
  });
});
