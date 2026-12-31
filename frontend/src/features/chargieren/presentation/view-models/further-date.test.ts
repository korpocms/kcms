import { describe, expect, it } from "vitest";
import { attendanceOf, attendancesOf, isPast } from "./further-date";

const date = {
  id: "d-1",
  slug: "2027-05-15-125-stiftungsfest",
  date: "2027-05-15",
  name: "125. Stiftungsfest",
  startsAt: "2027-05-15T17:00:00Z",
  endsAt: "2027-05-15T21:59:59Z",
  isAllDay: false,
  location: "",
  dressCode: "",
  host: null,
  isCancelled: false,
  participantCount: 0,
  isParticipant: false,
};

describe("isPast", () => {
  it("is so once its day is over in the instance's time zone", () => {
    // Midnight in Berlin is 22:00 UTC.
    expect(isPast(date, "Europe/Berlin", "2027-05-15T21:59:59Z")).toBe(false);
    expect(isPast(date, "Europe/Berlin", "2027-05-15T22:00:00Z")).toBe(true);
  });
});

describe("attendanceOf", () => {
  it("names the user before the number of participants", () => {
    const own = { ...date, participantCount: 3, isParticipant: true };
    expect(attendanceOf(own, false)).toEqual({ kind: "takes-part" });
    expect(attendanceOf(own, true)).toEqual({ kind: "took-part" });
    expect(attendanceOf({ ...own, isParticipant: false }, true)).toEqual({
      kind: "others",
      count: 3,
    });
    expect(attendanceOf(date, false)).toEqual({ kind: "nobody" });
  });

  it("is cancelled for everybody once it is", () => {
    const own = { ...date, participantCount: 1, isParticipant: true };
    expect(attendanceOf({ ...own, isCancelled: true }, false)).toEqual({
      kind: "cancelled",
    });
  });
});

describe("attendancesOf", () => {
  const own = { ...date, participantCount: 3, isParticipant: true };
  const count = { kind: "others", count: 3 };

  it("counts beside the user's own and a cancelled one", () => {
    expect(attendancesOf(own, false)).toEqual([{ kind: "takes-part" }, count]);
    expect(attendancesOf(own, true)).toEqual([{ kind: "took-part" }, count]);
    expect(attendancesOf({ ...own, isCancelled: true }, false)).toEqual([
      { kind: "cancelled" },
      count,
    ]);
  });

  it("says one thing where the count would add nothing", () => {
    expect(attendancesOf({ ...own, isParticipant: false }, false)).toEqual([
      count,
    ]);
    expect(attendancesOf(date, false)).toEqual([{ kind: "nobody" }]);
    expect(attendancesOf({ ...date, isCancelled: true }, false)).toEqual([
      { kind: "cancelled" },
    ]);
  });
});
