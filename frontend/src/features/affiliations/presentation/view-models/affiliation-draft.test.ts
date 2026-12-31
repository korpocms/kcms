import { describe, expect, it } from "vitest";
import {
  type AffiliationDraft,
  checkDraft,
  hasRoomForStep,
  NEW_AFFILIATION,
  stepRow,
  withNewStep,
  withoutStep,
  withStep,
} from "./affiliation-draft";

/** A draft of an organization with the Stationen filled in. */
function draftOf(
  ...steps: readonly { semester?: string; title?: string; note?: string }[]
): AffiliationDraft {
  const empty = { ...NEW_AFFILIATION, organizationId: "o-1", steps: [] };
  return steps.reduce<AffiliationDraft>((draft, step) => {
    const added = withNewStep(draft);
    const key = added.steps.at(-1)?.key ?? "";
    return withStep(added, key, {
      ...step,
      isNoteShown: step.note !== undefined,
    });
  }, empty);
}

const rows = (draft: AffiliationDraft) =>
  draft.steps.map((step, index) => stepRow(step, index + 1));

/** The rows after a refused save. */
function refusedRows(draft: AffiliationDraft) {
  const checked = checkDraft(draft);
  if (checked.kind === "valid") {
    throw new Error("The draft is valid.");
  }
  return rows(checked.draft);
}

describe("the rows", () => {
  it("begin with an empty one", () => {
    expect(rows(NEW_AFFILIATION)).toEqual([
      {
        key: "step-1",
        name: { kind: "untitled", position: 1 },
        semesterId: "",
        semesterProblem: "none",
        title: "",
        titleProblem: "none",
        note: { kind: "hidden" },
      },
    ]);
  });

  it("keep their key and content when one in the middle is removed", () => {
    const draft = draftOf(
      { semester: "2014W", title: "Rezeption" },
      { semester: "2016S", title: "Burschung" },
      { semester: "2016W", title: "Consenior", note: "Im Jubiläumssemester" },
    );
    const [first, second, third] = draft.steps;
    const removed = withoutStep(draft, second?.key ?? "");
    expect(removed.steps).toEqual([first, third]);
    const keys = withNewStep(removed).steps.map(({ key }) => key);
    expect(new Set(keys).size).toBe(3);
    expect(keys).not.toContain(second?.key);
  });

  it("are called by their title, or their position without one", () => {
    expect(
      rows(draftOf({ title: " Rezeption " }, { semester: "2014W" })).map(
        ({ name }) => name,
      ),
    ).toEqual([
      { kind: "titled", title: "Rezeption" },
      { kind: "untitled", position: 2 },
    ]);
  });

  it("are at most fifty", () => {
    expect(hasRoomForStep(draftOf(...Array(49).fill({})))).toBe(true);
    expect(hasRoomForStep(draftOf(...Array(50).fill({})))).toBe(false);
  });
});

describe("checking a draft", () => {
  it("drops empty rows and trims the others", () => {
    expect(
      checkDraft(
        draftOf(
          {},
          { semester: "2016W", title: " Consenior ", note: " Im Jubiläum " },
          { title: " ", note: " " },
          { semester: "2014W", title: "Rezeption", note: " " },
        ),
      ),
    ).toEqual({
      kind: "valid",
      input: {
        organizationId: "o-1",
        steps: [
          { semester: "2016W", title: "Consenior", note: "Im Jubiläum" },
          { semester: "2014W", title: "Rezeption", note: null },
        ],
      },
    });
  });

  it("needs an organization, and no Station", () => {
    expect(checkDraft(draftOf()).kind).toBe("valid");
    expect(checkDraft(NEW_AFFILIATION)).toEqual({
      kind: "invalid",
      draft: { ...NEW_AFFILIATION, isChecked: true },
    });
  });

  it("shows what a half-filled row misses", () => {
    const [blank, untitled, undated, noted] = refusedRows(
      draftOf({}, { semester: "2014W" }, { title: "Senior" }, { note: "x" }),
    );
    expect(blank).toMatchObject({
      semesterProblem: "none",
      titleProblem: "none",
    });
    expect(untitled).toMatchObject({
      semesterProblem: "none",
      titleProblem: "missing",
    });
    expect(undated).toMatchObject({
      semesterProblem: "missing",
      titleProblem: "none",
    });
    expect(noted).toMatchObject({
      semesterProblem: "missing",
      titleProblem: "missing",
    });
  });

  it("counts characters as the server does", () => {
    const longest = {
      semester: "2014W",
      title: "🎓".repeat(100),
      note: "ä".repeat(500),
    };
    expect(checkDraft(draftOf(longest)).kind).toBe("valid");
    expect(
      refusedRows(
        draftOf(
          { ...longest, title: "a".repeat(101) },
          { ...longest, note: "a".repeat(501) },
        ),
      ),
    ).toMatchObject([
      { titleProblem: "too-long", note: { problem: "none" } },
      { titleProblem: "none", note: { problem: "too-long" } },
    ]);
  });

  it("no longer complains once a row is complete, nor about a new one", () => {
    const checked = checkDraft(draftOf({ semester: "2014W" }));
    if (checked.kind === "valid") {
      throw new Error("The draft is valid.");
    }
    const [step] = checked.draft.steps;
    const filled = withNewStep(
      withStep(checked.draft, step?.key ?? "", { title: "Rezeption" }),
    );
    const added = withStep(filled, filled.steps[1]?.key ?? "", {
      semester: "2016S",
    });
    expect(rows(added).map(({ titleProblem }) => titleProblem)).toEqual([
      "none",
      "none",
    ]);
  });
});
