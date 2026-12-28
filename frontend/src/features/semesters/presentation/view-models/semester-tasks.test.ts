import { describe, expect, it } from "vitest";
import type {
  PositionEntry,
  SemesterDetails,
  SemesterEntry,
} from "../../domain/public-api/semesters-facade";
import { semesterTasksOf, semestersAround } from "./semester-tasks";

const semester = (id: string, startsOn: string): SemesterEntry => ({
  id,
  displayName: id,
  startsOn,
  endsOn: null,
});

const position = (id: string, isCharge: boolean): PositionEntry => ({
  id,
  displayName: id,
  sortOrder: 0,
  abbreviation: null,
  isCharge,
  isArchived: false,
});

const POSITIONS = [position("senior", true), position("kassenwart", false)];

const details = (
  id: string,
  assignments: readonly {
    positionId: string;
    isDischarged?: boolean | null;
    canDischarge?: boolean;
  }[],
): SemesterDetails => ({
  semester: semester(id, "2026-04-01"),
  assignments: assignments.map((assignment, index) => ({
    memberId: `m${index}`,
    memberName: `M${index}`,
    isDischarged: null,
    canDischarge: true,
    ...assignment,
  })),
});

const NONE = { current: undefined, next: undefined, previous: undefined };

describe("semestersAround", () => {
  const list = [
    semester("SS 2027", "2027-04-01"),
    semester("WS 2026/27", "2026-10-01"),
    semester("SS 2026", "2026-04-01"),
  ];

  it("finds the current, the next, and the previous semester", () => {
    expect(semestersAround(list, "2026-12-27")).toEqual({
      current: list[1],
      next: list[0],
      previous: list[2],
    });
  });

  it("has no next semester while none is recorded", () => {
    expect(semestersAround(list, "2027-05-01").next).toBeUndefined();
  });
});

describe("semesterTasksOf", () => {
  it("asks to discharge only the Chargen still open that the caller may discharge", () => {
    const tasks = semesterTasksOf(POSITIONS, {
      ...NONE,
      previous: details("SS 2026", [
        { positionId: "senior" },
        { positionId: "senior", isDischarged: true },
        { positionId: "senior", isDischarged: false },
        { positionId: "senior", canDischarge: false },
        { positionId: "kassenwart" },
      ]),
    });
    expect(tasks.undischarged).toEqual({
      semester: { id: "SS 2026", displayName: "SS 2026" },
      count: 1,
    });
  });

  it("leaves out discharging once every Charge is decided", () => {
    const tasks = semesterTasksOf(POSITIONS, {
      ...NONE,
      previous: details("SS 2026", [
        { positionId: "senior", isDischarged: true },
        { positionId: "senior", isDischarged: false },
        { positionId: "kassenwart" },
      ]),
    });
    expect(tasks.undischarged).toBeUndefined();
  });

  it("leaves out discharging when the caller may discharge none", () => {
    const tasks = semesterTasksOf(POSITIONS, {
      ...NONE,
      previous: details("SS 2026", [
        { positionId: "senior", canDischarge: false },
      ]),
    });
    expect(tasks.undischarged).toBeUndefined();
  });

  it("asks to enter Chargen only for semesters without one", () => {
    const tasks = semesterTasksOf(POSITIONS, {
      ...NONE,
      current: details("WS 2026/27", [{ positionId: "senior" }]),
      next: details("SS 2027", [{ positionId: "kassenwart" }]),
    });
    expect(tasks.withoutChargen).toEqual([
      { id: "SS 2027", displayName: "SS 2027" },
    ]);
  });

  it("asks for nothing while the details or the positions load", () => {
    expect(semesterTasksOf(POSITIONS, NONE)).toEqual({
      withoutChargen: [],
      undischarged: undefined,
    });
    expect(
      semesterTasksOf([], {
        ...NONE,
        current: details("WS 2026/27", []),
      }).withoutChargen,
    ).toEqual([]);
  });
});
